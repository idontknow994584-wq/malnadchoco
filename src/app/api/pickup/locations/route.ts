import { NextResponse } from "next/server";
import { getActivePickupLocations } from "@/services/pickup.service";

export async function GET() {
  const locations = await getActivePickupLocations();
  return NextResponse.json({ locations });
}
