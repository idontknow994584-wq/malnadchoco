import { NextResponse } from "next/server";
import { apiError } from "@/lib/api-error";
import { isTrustedOrigin } from "@/lib/csrf";
import { destroySession } from "@/lib/auth/session";

export async function POST(request: Request) {
  if (!isTrustedOrigin(request)) {
    return apiError(403, "FORBIDDEN_ORIGIN", "Request origin not allowed.");
  }
  await destroySession();
  return NextResponse.json({ ok: true });
}
