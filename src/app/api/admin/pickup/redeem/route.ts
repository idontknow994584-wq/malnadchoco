import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/api-error";
import { isTrustedOrigin } from "@/lib/csrf";
import { AuthError, requireCapability } from "@/lib/auth/require-role";
import { writeAuditLog } from "@/lib/auth/audit";
import { redeemPickup, PickupScanError } from "@/services/pickup-scan.service";

const bodySchema = z.object({
  orderId: z.string().uuid(),
  note: z.string().max(500).optional(),
});

export async function POST(request: Request) {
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

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "A valid order id is required.");
  }

  try {
    await redeemPickup(parsed.data.orderId, session.adminId, parsed.data.note);
  } catch (error) {
    if (error instanceof PickupScanError) {
      return apiError(400, error.code, error.message);
    }
    throw error;
  }

  await writeAuditLog({
    adminId: session.adminId,
    action: "pickup.redeem",
    entityType: "Order",
    entityId: parsed.data.orderId,
  });

  return NextResponse.json({ ok: true });
}
