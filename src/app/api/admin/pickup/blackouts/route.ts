import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/api-error";
import { isTrustedOrigin } from "@/lib/csrf";
import { AuthError, requireCapability } from "@/lib/auth/require-role";
import { writeAuditLog } from "@/lib/auth/audit";
import {
  createBlackout,
  PickupSettingsError,
} from "@/services/admin/pickup-settings.service";

const bodySchema = z.object({
  locationId: z.string().uuid(),
  date: z.string(),
  reason: z.string().max(200).optional(),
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
    return apiError(400, "VALIDATION_ERROR", "Invalid blackout.");
  }

  try {
    const blackout = await createBlackout(
      parsed.data.locationId,
      parsed.data.date,
      parsed.data.reason,
    );
    await writeAuditLog({
      adminId: session.adminId,
      action: "pickup.blackout.create",
      entityType: "PickupBlackout",
      entityId: blackout.id,
    });
    return NextResponse.json({ blackout }, { status: 201 });
  } catch (error) {
    if (error instanceof PickupSettingsError)
      return apiError(400, error.code, error.message);
    throw error;
  }
}
