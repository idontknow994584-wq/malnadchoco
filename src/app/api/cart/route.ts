import { NextResponse } from "next/server";
import { getCurrentCart, getCartTotals } from "@/services/cart.service";
import { getPublicSettings } from "@/services/content.service";

export async function GET() {
  const cart = await getCurrentCart();
  const settings = await getPublicSettings();
  if (!cart) {
    return NextResponse.json({
      lines: [],
      subtotalPaise: 0,
      taxPaise: 0,
      totalPaise: 0,
      itemCount: 0,
    });
  }
  const totals = await getCartTotals(cart.id, settings.maxQuantityPerLine);
  return NextResponse.json(totals);
}
