import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { releaseExpiredReservations } from "@/services/reservation.service";

/**
 * Safety net for Section 8.4 — lazy release at checkout/slot/stock
 * queries is the primary mechanism; this cron catches anything that
 * fell through (e.g. an abandoned checkout nobody ever queried again).
 */
export async function GET(request: Request) {
  const auth = request.headers.get("authorization");
  if (auth !== `Bearer ${env.CRON_SECRET}`) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Unauthorized" } },
      { status: 401 },
    );
  }

  const released = await releaseExpiredReservations();
  return NextResponse.json({ released });
}
