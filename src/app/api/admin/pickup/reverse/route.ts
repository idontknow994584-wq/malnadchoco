import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/api-error";
import { isTrustedOrigin } from "@/lib/csrf";
import { AuthError, requireCapability } from "@/lib/auth/require-role";
import { writeAuditLog } from "@/lib/auth/audit";
import { reverseCollection, PickupScanError } from "@/services/pickup-scan.service";

const bodySchema = z.object({
  orderId: z.string().uuid(),
  reason: z.string().min(1).max(500),
});

/** Staff-correctable reversal of an accidental scan (Build Spec Section 15.3). */
export async function POST(request: Request) {
  if (!isTrustedOrigin(request)) {
    return apiError(403, "FORBIDDEN_ORIGIN", "Request origin not allowed.");
  }
  let session;
  try {
    session = await requireCapability("pickup.reverseCollection");
  } catch (error) {
    if (error instanceof AuthError)
      return apiError(error.status, "UNAUTHORIZED", error.message);
    throw error;
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "An order id and reason are required.");
  }

  try {
    await reverseCollection(parsed.data.orderId, session.adminId, parsed.data.reason);
  } catch (error) {
    if (error instanceof PickupScanError) {
      return apiError(400, error.code, error.message);
    }
    throw error;
  }

  await writeAuditLog({
    adminId: session.adminId,
    action: "pickup.reverse",
    entityType: "Order",
    entityId: parsed.data.orderId,
    metadata: { reason: parsed.data.reason },
  });

  return NextResponse.json({ ok: true });
}
