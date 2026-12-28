import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/api-error";
import { isTrustedOrigin } from "@/lib/csrf";
import { AuthError, requireCapability } from "@/lib/auth/require-role";
import { writeAuditLog } from "@/lib/auth/audit";
import {
  createLocation,
  listLocationsWithDetails,
} from "@/services/admin/pickup-settings.service";

const bodySchema = z.object({
  name: z.string().min(1).max(200),
  address: z.string().min(1).max(500),
  phone: z.string().max(20).optional(),
  mapUrl: z.string().url().optional(),
});

export async function GET() {
  try {
    await requireCapability("pickup.manageSettings");
  } catch (error) {
    if (error instanceof AuthError)
      return apiError(error.status, "UNAUTHORIZED", error.message);
    throw error;
  }
  const locations = await listLocationsWithDetails();
  return NextResponse.json({ locations });
}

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
    return apiError(400, "VALIDATION_ERROR", "Invalid pickup location.");
  }

  const location = await createLocation(parsed.data);
  await writeAuditLog({
    adminId: session.adminId,
    action: "pickup.location.create",
    entityType: "PickupLocation",
    entityId: location.id,
  });
  return NextResponse.json({ location }, { status: 201 });
}
