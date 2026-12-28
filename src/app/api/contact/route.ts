import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/api-error";
import { isTrustedOrigin } from "@/lib/csrf";
import { checkRateLimit } from "@/lib/rate-limit";
import { notifyContactForm } from "@/services/notification.service";

const bodySchema = z.object({
  name: z.string().min(1).max(200),
  email: z.string().email(),
  message: z.string().min(1).max(5000),
  // Honeypot: real users never fill this hidden field in. Accepts any
  // string (not `.max(0)`) so a filled-in value still parses — it must
  // reach the honeypot check below and get a fake success, not a
  // validation error that would tip a bot off that it was filtered.
  company: z.string().optional(),
});

export async function POST(request: Request) {
  if (!isTrustedOrigin(request)) {
    return apiError(403, "FORBIDDEN_ORIGIN", "Request origin not allowed.");
  }
  const rateLimit = await checkRateLimit("contact", request);
  if (!rateLimit.allowed) {
    return apiError(
      429,
      "RATE_LIMITED",
      "Too many messages sent. Please try again later.",
    );
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      "Please fill in your name, email and a message.",
    );
  }
  if (parsed.data.company) {
    // Honeypot tripped — pretend success without sending anything.
    return NextResponse.json({ ok: true });
  }

  await notifyContactForm(parsed.data.name, parsed.data.email, parsed.data.message);
  return NextResponse.json({ ok: true });
}
