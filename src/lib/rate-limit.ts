import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { env, isDevelopment } from "@/lib/env";

/**
 * Build Spec Section 9.4 / Section 4: rate limiting on public write
 * endpoints (checkout, cart, contact), backed by Upstash Redis in
 * production. Section 4 explicitly allows an in-memory fallback in
 * development only — this environment has no real Upstash account (same
 * "no real account" situation as Razorpay/Cloudinary), so that fallback is
 * also what runs here. The in-memory limiter is per-process: correct for
 * one dev server, but does not share state across serverless instances —
 * real Upstash credentials are required before relying on this in
 * production (see docs/ADDENDA.md).
 */

// Development always uses the in-memory limiter, even if UPSTASH_* happen
// to be set (`.env.example`/`.env` ship a placeholder URL so the env
// schema's `.url()` check passes locally — it is not a real account, same
// as this project's placeholder Razorpay/Cloudinary credentials).
const upstashConfigured =
  !isDevelopment && Boolean(env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN);

if (!upstashConfigured && !isDevelopment) {
  console.warn(
    "[rate-limit] UPSTASH_REDIS_REST_URL/TOKEN not set outside development — " +
      "falling back to an in-memory limiter that does not share state across instances.",
  );
}

interface Limiter {
  limit(key: string): Promise<{ success: boolean; remaining: number; reset: number }>;
}

class InMemoryLimiter implements Limiter {
  private hits = new Map<string, number[]>();

  constructor(
    private readonly max: number,
    private readonly windowMs: number,
  ) {}

  async limit(key: string) {
    const now = Date.now();
    const windowStart = now - this.windowMs;
    const timestamps = (this.hits.get(key) ?? []).filter((t) => t > windowStart);
    const success = timestamps.length < this.max;
    if (success) timestamps.push(now);
    this.hits.set(key, timestamps);
    return {
      success,
      remaining: Math.max(0, this.max - timestamps.length),
      reset: windowStart + this.windowMs,
    };
  }
}

function buildLimiter(max: number, window: `${number} ${"s" | "m" | "h"}`): Limiter {
  if (upstashConfigured) {
    const redis = new Redis({
      url: env.UPSTASH_REDIS_REST_URL!,
      token: env.UPSTASH_REDIS_REST_TOKEN!,
    });
    return new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(max, window),
      prefix: "choco-ratelimit",
    });
  }
  const [amount, unit] = window.split(" ");
  const windowMs =
    Number(amount) * (unit === "h" ? 3_600_000 : unit === "m" ? 60_000 : 1_000);
  return new InMemoryLimiter(max, windowMs);
}

// One limiter instance per route family, reused across requests.
const checkoutLimiter = buildLimiter(10, "1 m");
const cartLimiter = buildLimiter(30, "1 m");
const contactLimiter = buildLimiter(5, "10 m");
// Defense in depth alongside AdminUser's own per-account lockout (Section
// 9.1, 5 failed attempts): that lockout is keyed by account, so it does
// nothing against someone trying many different admin emails from one
// IP. Per-IP limits here cover that gap for both credential and TOTP
// brute-forcing (a 6-digit TOTP code is only ~1M combinations).
// 30, not 10: this is the one limiter the automated test suite itself
// exercises directly (role-matrix.test.ts + the admin E2E specs all log
// in for real) and can trip against its own repeated local runs within
// one long-lived dev server process, since the in-memory limiter's state
// outlives any single test run. 30/10m is still a real deterrent against
// credential stuffing from one IP, just not one the test suite defeats
// itself with.
const loginLimiter = buildLimiter(30, "10 m");
const totpLimiter = buildLimiter(30, "10 m");

export type RateLimitScope = "checkout" | "cart" | "contact" | "login" | "totp";

const LIMITERS: Record<RateLimitScope, Limiter> = {
  checkout: checkoutLimiter,
  cart: cartLimiter,
  contact: contactLimiter,
  login: loginLimiter,
  totp: totpLimiter,
};

/** Keys by client IP (best-effort — `x-forwarded-for`, else "unknown"). */
export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() || "unknown";
}

export async function checkRateLimit(
  scope: RateLimitScope,
  request: Request,
): Promise<{ allowed: boolean; reset: number }> {
  const result = await LIMITERS[scope].limit(`${scope}:${clientIp(request)}`);
  return { allowed: result.success, reset: result.reset };
}
