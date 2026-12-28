import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/api-error";
import { isTrustedOrigin } from "@/lib/csrf";
import { checkRateLimit } from "@/lib/rate-limit";
import { clearPendingAuth, getPendingAuth } from "@/lib/auth/pending-auth";
import { createSession, getSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import {
  AuthServiceError,
  confirmTotpSetup,
  verifyTotpLogin,
} from "@/services/auth.service";

/**
 * Two cases in one endpoint, distinguished by whether `secretBase32` and
 * `recoveryCodes` are present:
 * - First enrolment (from /2fa/setup): confirms the code and saves the secret.
 * - Ordinary login: verifies the code (or a recovery code) against the
 *   already-saved secret and completes the login.
 */
const bodySchema = z.object({
  token: z.string().min(6).max(64),
  secretBase32: z.string().optional(),
  recoveryCodes: z.array(z.string()).optional(),
});

export async function POST(request: Request) {
  if (!isTrustedOrigin(request)) {
    return apiError(403, "FORBIDDEN_ORIGIN", "Request origin not allowed.");
  }
  const rateLimit = await checkRateLimit("totp", request);
  if (!rateLimit.allowed) {
    return apiError(429, "RATE_LIMITED", "Too many attempts. Please try again shortly.");
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Enter your 6-digit code.");
  }

  const existingSession = await getSession();
  const pendingAdminId = existingSession ? null : await getPendingAuth();
  const adminId = existingSession?.adminId ?? pendingAdminId;
  if (!adminId) {
    return apiError(401, "UNAUTHENTICATED", "Please sign in again.");
  }

  try {
    if (parsed.data.secretBase32 && parsed.data.recoveryCodes) {
      await confirmTotpSetup(
        adminId,
        parsed.data.secretBase32,
        parsed.data.token,
        parsed.data.recoveryCodes,
      );
    } else {
      const ok = await verifyTotpLogin(adminId, parsed.data.token);
      if (!ok) {
        return apiError(
          401,
          "INVALID_TOTP_CODE",
          "That code didn't match. Please try again.",
        );
      }
    }
  } catch (error) {
    if (error instanceof AuthServiceError) {
      return apiError(400, error.code, error.message);
    }
    throw error;
  }

  if (!existingSession) {
    const admin = await db.adminUser.findUniqueOrThrow({ where: { id: adminId } });
    await createSession(admin.id, {
      ip: request.headers.get("x-forwarded-for") ?? undefined,
      userAgent: request.headers.get("user-agent") ?? undefined,
    });
    await clearPendingAuth();
  }

  return NextResponse.json({ ok: true });
}
