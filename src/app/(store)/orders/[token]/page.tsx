import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { ReservationCountdown } from "@/components/checkout/reservation-countdown";
import { formatPaise } from "@/lib/money";
import { getOrderByAccessToken } from "@/services/order.service";

export const metadata: Metadata = { title: "Order status" };

const STATUS_LABELS: Record<string, string> = {
  PENDING_PAYMENT: "Awaiting payment",
  CONFIRMED: "Confirmed",
  PREPARING: "Preparing",
  READY_FOR_PICKUP: "Ready for pickup",
  COLLECTED: "Collected",
  CANCELLED: "Cancelled",
  EXPIRED: "Expired",
};

export default async function OrderTrackingPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const order = await getOrderByAccessToken(token);
  if (!order) notFound();

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <h1 className="font-[family-name:var(--font-heading)] text-3xl font-semibold text-[var(--color-ink-text)]">
        Order {order.orderNumber}
      </h1>

      <div className="mt-4">
        <Badge
          tone={
            order.orderStatus === "CANCELLED" || order.orderStatus === "EXPIRED"
              ? "error"
              : "neutral"
          }
        >
          {STATUS_LABELS[order.orderStatus] ?? order.orderStatus}
        </Badge>
      </div>

      {order.orderStatus === "PENDING_PAYMENT" && order.reservationExpiresAt && (
        <div className="mt-4">
          <ReservationCountdown expiresAt={order.reservationExpiresAt.toISOString()} />
          <p className="mt-2 text-sm text-[var(--color-ink-text)]/70">
            Online payment isn&apos;t wired up yet — the Razorpay integration arrives in
            Milestone 6. Your stock and pickup slot are genuinely reserved for the window
            above.
          </p>
        </div>
      )}

      <div className="mt-6 rounded-[var(--radius-brand)] bg-white p-4 shadow-[var(--shadow-brand)]">
        <h2 className="mb-2 font-semibold text-[var(--color-ink-text)]">Pickup</h2>
        <p className="text-sm text-[var(--color-ink-text)]/80">
          {order.pickupLocation.name} — {order.pickupLocation.address}
        </p>
        <p className="text-sm text-[var(--color-ink-text)]/80">
          {order.pickupDateSnapshot.toISOString().slice(0, 10)},{" "}
          {order.pickupStartSnapshot}–{order.pickupEndSnapshot}
        </p>
      </div>

      <div className="mt-6">
        <h2 className="mb-2 font-semibold text-[var(--color-ink-text)]">Items</h2>
        <ul className="divide-y divide-[var(--color-cocoa-dark)]/10">
          {order.items.map((item) => (
            <li key={item.id} className="flex justify-between py-2 text-sm">
              <span>
                {item.nameSnapshot} ({item.variantSnapshot}) × {item.quantity}
              </span>
              <span>{formatPaise(item.lineTotalPaise)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-2 flex justify-between border-t border-[var(--color-cocoa-dark)]/10 pt-2 font-semibold">
          <span>Total</span>
          <span>{formatPaise(order.totalPaise)}</span>
        </div>
      </div>

      <p className="mt-8 text-xs text-[var(--color-ink-text)]/50">
        Save this page&apos;s link to check your order status later.
      </p>
    </div>
  );
}
