import { env } from "@/lib/env";

/**
 * CSRF defence for state-changing requests (Build Spec Section 9.4):
 * SameSite cookies plus an Origin header check. Call at the top of every
 * POST/PATCH/DELETE route handler.
 */
export function isTrustedOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  // Same-origin requests without an Origin header (some same-site
  // navigations) are allowed; cross-origin requests always send Origin.
  if (!origin) return true;
  return origin === env.NEXT_PUBLIC_APP_URL;
}
