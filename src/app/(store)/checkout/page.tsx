import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CheckoutWizard } from "@/components/checkout/checkout-wizard";
import { getCartTotals, getCurrentCart } from "@/services/cart.service";
import { getPublicSettings } from "@/services/content.service";
import { getActivePickupLocations } from "@/services/pickup.service";

export const metadata: Metadata = { title: "Checkout" };

export default async function CheckoutPage() {
  const settings = await getPublicSettings();
  const cart = await getCurrentCart();
  const totals = cart
    ? await getCartTotals(cart.id, settings.maxQuantityPerLine)
    : { lines: [], subtotalPaise: 0, taxPaise: 0, totalPaise: 0, itemCount: 0 };

  if (
    totals.lines.length === 0 ||
    totals.subtotalPaise < settings.minimumOrderPaise ||
    totals.lines.some((l) => !l.isActive || (l.trackInventory && l.stockQuantity <= 0))
  ) {
    redirect("/cart");
  }

  const locations = await getActivePickupLocations();

  return (
    <CheckoutWizard
      totalPaise={totals.totalPaise}
      locations={locations.map((l) => ({ id: l.id, name: l.name, address: l.address }))}
      brandName={settings.brandName}
    />
  );
}
