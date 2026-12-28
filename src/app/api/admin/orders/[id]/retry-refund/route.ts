import { NextResponse } from "next/server";
import { apiError } from "@/lib/api-error";
import { isTrustedOrigin } from "@/lib/csrf";
import { AuthError, requireCapability } from "@/lib/auth/require-role";
import { writeAuditLog } from "@/lib/auth/audit";
import { retryRefund, OrderActionError } from "@/services/admin/order.service";

/** Retries a refund that failed during cancellation (gateway timeout, etc). */
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!isTrustedOrigin(_request)) {
    return apiError(403, "FORBIDDEN_ORIGIN", "Request origin not allowed.");
  }
  let session;
  try {
    session = await requireCapability("orders.refund");
  } catch (error) {
    if (error instanceof AuthError)
      return apiError(error.status, "UNAUTHORIZED", error.message);
    throw error;
  }

  const { id } = await params;

  try {
    await retryRefund(id, session.adminId);
  } catch (error) {
    if (error instanceof OrderActionError)
      return apiError(400, error.code, error.message);
    throw error;
  }

  await writeAuditLog({
    adminId: session.adminId,
    action: "orders.retryRefund",
    entityType: "Order",
    entityId: id,
  });

  return NextResponse.json({ ok: true });
}
