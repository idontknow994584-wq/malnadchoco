import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/api-error";
import { isTrustedOrigin } from "@/lib/csrf";
import { AuthError, requireCapability } from "@/lib/auth/require-role";
import { writeAuditLog } from "@/lib/auth/audit";
import { deleteSchedule, updateSchedule } from "@/services/admin/pickup-settings.service";

const bodySchema = z.object({ isActive: z.boolean() });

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
    return apiError(400, "VALIDATION_ERROR", "Invalid update.");
  }

  const schedule = await updateSchedule(id, parsed.data.isActive);
  await writeAuditLog({
    adminId: session.adminId,
    action: "pickup.schedule.update",
    entityType: "PickupSchedule",
    entityId: id,
  });
  return NextResponse.json({ schedule });
}

export async function DELETE(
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
  await deleteSchedule(id);
  await writeAuditLog({
    adminId: session.adminId,
    action: "pickup.schedule.delete",
    entityType: "PickupSchedule",
    entityId: id,
  });
  return NextResponse.json({ ok: true });
}
