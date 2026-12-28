import { NextResponse } from "next/server";
import { apiError } from "@/lib/api-error";
import { AuthError, requireCapability } from "@/lib/auth/require-role";
import { getSlotsForDate } from "@/services/admin/pickup-settings.service";

export async function GET(request: Request) {
  try {
    await requireCapability("pickup.manageSettings");
  } catch (error) {
    if (error instanceof AuthError)
      return apiError(error.status, "UNAUTHORIZED", error.message);
    throw error;
  }

  const params = new URL(request.url).searchParams;
  const locationId = params.get("locationId");
  const date = params.get("date");
  if (!locationId || !date) {
    return apiError(400, "VALIDATION_ERROR", "locationId and date are required.");
  }

  const slots = await getSlotsForDate(locationId, date);
  return NextResponse.json({ slots });
}
