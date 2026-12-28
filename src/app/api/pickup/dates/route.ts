import { NextResponse } from "next/server";
import { apiError } from "@/lib/api-error";
import { getBookableDates } from "@/services/pickup.service";
import { getPublicSettings } from "@/services/content.service";
import { releaseExpiredReservations } from "@/services/reservation.service";

export async function GET(request: Request) {
  const locationId = new URL(request.url).searchParams.get("locationId");
  if (!locationId) {
    return apiError(400, "VALIDATION_ERROR", "locationId is required.");
  }

  // Lazy release (Section 8.4): a slot-availability query is one of the
  // trigger points for reclaiming expired reservations.
  await releaseExpiredReservations();

  const settings = await getPublicSettings();
  const dates = await getBookableDates(
    locationId,
    settings.pickupLeadTimeHours,
    settings.pickupBookingWindowDays,
  );
  return NextResponse.json({ dates });
}
