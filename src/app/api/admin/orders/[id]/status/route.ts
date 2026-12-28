import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/api-error";
import { isTrustedOrigin } from "@/lib/csrf";
import { AuthError, requireCapability } from "@/lib/auth/require-role";
import { writeAuditLog } from "@/lib/auth/audit";
import { updateOrderStatus, OrderActionError } from "@/services/admin/order.service";

const bodySchema = z.object({
  toStatus: z.enum(["PREPARING", "READY_FOR_PICKUP", "COLLECTED"]),
  note: z.string().max(500).optional(),
});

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
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "A valid status is required.");
  }

  try {
    await updateOrderStatus(id, parsed.data.toStatus, session.adminId, parsed.data.note);
  } catch (error) {
    if (error instanceof OrderActionError)
      return apiError(400, error.code, error.message);
    throw error;
  }

  await writeAuditLog({
    adminId: session.adminId,
    action: "orders.updateStatus",
    entityType: "Order",
    entityId: id,
    metadata: { toStatus: parsed.data.toStatus },
  });

  return NextResponse.json({ ok: true });
}
