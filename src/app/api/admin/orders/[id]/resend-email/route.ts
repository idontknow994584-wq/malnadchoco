import { NextResponse } from "next/server";
import { apiError } from "@/lib/api-error";
import { isTrustedOrigin } from "@/lib/csrf";
import { AuthError, requireCapability } from "@/lib/auth/require-role";
import { writeAuditLog } from "@/lib/auth/audit";
import {
  resendOrderConfirmedEmail,
  OrderActionError,
} from "@/services/admin/order.service";

/** Build Spec Section 16.1: a Resend button next to a FAILED EmailLog row. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!isTrustedOrigin(request)) {
    return apiError(403, "FORBIDDEN_ORIGIN", "Request origin not allowed.");
  }
  let session;
  try {
    session = await requireCapability("orders.updateStatus");
  } catch (error) {
    if (error instanceof AuthError)
      return apiError(error.status, "UNAUTHORIZED", error.message);
    throw error;
  }

  const { id } = await params;
  try {
    await resendOrderConfirmedEmail(id);
  } catch (error) {
    if (error instanceof OrderActionError)
      return apiError(400, error.code, error.message);
    throw error;
  }

  await writeAuditLog({
    adminId: session.adminId,
    action: "orders.resendEmail",
    entityType: "Order",
    entityId: id,
  });

  return NextResponse.json({ ok: true });
}
