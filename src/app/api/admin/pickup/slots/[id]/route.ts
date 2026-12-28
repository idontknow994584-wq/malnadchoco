import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/api-error";
import { isTrustedOrigin } from "@/lib/csrf";
import { AuthError, requireCapability } from "@/lib/auth/require-role";
import { writeAuditLog } from "@/lib/auth/audit";
import {
  overrideSlotCapacity,
  PickupSettingsError,
} from "@/services/admin/pickup-settings.service";

const bodySchema = z.object({ capacity: z.number().int().min(0).max(10000) });

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!isTrustedOrigin(request)) {
    return apiError(403, "FORBIDDEN_ORIGIN", "Request origin not allowed.");
  }
  let session;
  try {
    session = await requireCapability("pickup.manageSettings");
  } catch (error) {
    if (error instanceof AuthError)
      return apiError(error.status, "UNAUTHORIZED", error.message);
    throw error;
  }

  const { id } = await params;
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "A valid capacity is required.");
  }

  try {
    const slot = await overrideSlotCapacity(id, parsed.data.capacity);
    await writeAuditLog({
      adminId: session.adminId,
      action: "pickup.slot.override",
      entityType: "PickupSlot",
      entityId: id,
      metadata: { capacity: parsed.data.capacity },
    });
    return NextResponse.json({ slot });
  } catch (error) {
    if (error instanceof PickupSettingsError)
      return apiError(400, error.code, error.message);
    throw error;
  }
}
