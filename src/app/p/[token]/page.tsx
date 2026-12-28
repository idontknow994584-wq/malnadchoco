import type { Metadata } from "next";
import { redirect, notFound } from "next/navigation";
import { AuthError, requireCapability } from "@/lib/auth/require-role";
import {
  lookupOrderByPickupToken,
  PickupScanError,
} from "@/services/pickup-scan.service";
import { PickupRedeemPanel } from "@/components/admin/pickup-redeem-panel";

export const instant = false;
export const metadata: Metadata = { title: "Pickup scan" };

/**
 * Build Spec Section 15.2–15.3: this is the URL embedded in the pickup QR
 * code. A generic phone camera opens it directly; staff must still be
 * signed in to the admin (same capability as the in-admin scan page) to
 * see or act on the order.
 */
export default async function PickupScanLandingPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  let session;
  try {
    session = await requireCapability("orders.updateStatus");
  } catch (error) {
    if (error instanceof AuthError) redirect("/admin/login");
    throw error;
  }

  const { token } = await params;
  let order;
  try {
    order = await lookupOrderByPickupToken(token);
  } catch (error) {
    if (error instanceof PickupScanError) notFound();
    throw error;
  }

  return (
    <main className="mx-auto max-w-lg px-4 py-10">
      <PickupRedeemPanel
        isOwner={session.role === "OWNER"}
        order={{
          id: order.id,
          orderNumber: order.orderNumber,
          customerName: order.customerName,
          orderStatus: order.orderStatus,
          pickupLocationName: order.pickupLocation.name,
          pickupDate: order.pickupDateSnapshot.toISOString().slice(0, 10),
          pickupStart: order.pickupStartSnapshot,
          pickupEnd: order.pickupEndSnapshot,
          items: order.items.map((i) => ({
            name: i.nameSnapshot,
            variant: i.variantSnapshot,
            quantity: i.quantity,
          })),
          totalPaise: order.totalPaise,
        }}
      />
    </main>
  );
}
