import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/api-error";
import { isTrustedOrigin } from "@/lib/csrf";
import { AuthError, requireCapability } from "@/lib/auth/require-role";
import { writeAuditLog } from "@/lib/auth/audit";
import {
  createSchedule,
  PickupSettingsError,
} from "@/services/admin/pickup-settings.service";

const bodySchema = z.object({
  locationId: z.string().uuid(),
  weekday: z.number().int().min(0).max(6),
  opensAt: z.string(),
  closesAt: z.string(),
  slotMinutes: z.number().int().min(5).max(480),
  capacityPerSlot: z.number().int().min(1).max(1000),
});

export async function POST(request: Request) {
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

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Invalid schedule rule.");
  }

  try {
    const schedule = await createSchedule(parsed.data);
    await writeAuditLog({
      adminId: session.adminId,
      action: "pickup.schedule.create",
      entityType: "PickupSchedule",
      entityId: schedule.id,
    });
    return NextResponse.json({ schedule }, { status: 201 });
  } catch (error) {
    if (error instanceof PickupSettingsError)
      return apiError(400, error.code, error.message);
    throw error;
  }
}
