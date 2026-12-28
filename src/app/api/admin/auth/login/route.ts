import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/api-error";
import { isTrustedOrigin } from "@/lib/csrf";
import { checkRateLimit } from "@/lib/rate-limit";
import { setPendingAuth } from "@/lib/auth/pending-auth";
import { createSession } from "@/lib/auth/session";
import { AuthServiceError, login } from "@/services/auth.service";

const bodySchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(request: Request) {
  if (!isTrustedOrigin(request)) {
    return apiError(403, "FORBIDDEN_ORIGIN", "Request origin not allowed.");
  }
  const rateLimit = await checkRateLimit("login", request);
  if (!rateLimit.allowed) {
    return apiError(
      429,
      "RATE_LIMITED",
      "Too many sign-in attempts. Please try again shortly.",
    );
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Enter an email and password.");
  }

  try {
    const result = await login(parsed.data.email, parsed.data.password);

    if (result.requiresTotpSetup || result.requiresTotpVerification) {
      await setPendingAuth(result.adminId);
      return NextResponse.json({
        requiresTotpSetup: result.requiresTotpSetup,
        requiresTotpVerification: result.requiresTotpVerification,
      });
    }

    await createSession(result.adminId, {
      ip: request.headers.get("x-forwarded-for") ?? undefined,
      userAgent: request.headers.get("user-agent") ?? undefined,
    });
    return NextResponse.json({
      requiresTotpSetup: false,
      requiresTotpVerification: false,
    });
  } catch (error) {
    if (error instanceof AuthServiceError) {
      return apiError(401, error.code, error.message);
    }
    throw error;
  }
}
