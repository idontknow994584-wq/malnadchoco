import { NextResponse } from "next/server";
import { apiError } from "@/lib/api-error";
import { isTrustedOrigin } from "@/lib/csrf";
import { getPendingAuth } from "@/lib/auth/pending-auth";
import { getSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { beginTotpSetup } from "@/services/auth.service";

/** Begins TOTP enrolment, from either the pending-login state (first login) or a signed-in settings page. */
export async function POST(request: Request) {
  if (!isTrustedOrigin(request)) {
    return apiError(403, "FORBIDDEN_ORIGIN", "Request origin not allowed.");
  }

  const session = await getSession();
  const pendingAdminId = session ? null : await getPendingAuth();
  const adminId = session?.adminId ?? pendingAdminId;
  if (!adminId) {
    return apiError(401, "UNAUTHENTICATED", "Please sign in again.");
  }

  const admin = await db.adminUser.findUniqueOrThrow({ where: { id: adminId } });
  const setup = beginTotpSetup(admin.email);
  return NextResponse.json(setup);
}
