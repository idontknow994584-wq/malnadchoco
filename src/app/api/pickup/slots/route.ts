import { NextResponse } from "next/server";
import { apiError } from "@/lib/api-error";
import { getSlotsForDate } from "@/services/pickup.service";
import { getPublicSettings } from "@/services/content.service";
import { releaseExpiredReservations } from "@/services/reservation.service";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const locationId = url.searchParams.get("locationId");
  const date = url.searchParams.get("date");
  if (!locationId || !date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      "locationId and date (YYYY-MM-DD) are required.",
    );
  }

  await releaseExpiredReservations();

  const settings = await getPublicSettings();
  const slots = await getSlotsForDate(
    locationId,
    date,
    settings.pickupLeadTimeHours,
    settings.pickupBookingWindowDays,
  );
  return NextResponse.json({ slots });
}
