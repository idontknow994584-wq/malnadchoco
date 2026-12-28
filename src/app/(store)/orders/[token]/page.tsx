import type { Metadata } from "next";
import Link from "next/link";
import Script from "next/script";
import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { ReservationCountdown } from "@/components/checkout/reservation-countdown";
import { PaymentStatusPoller } from "@/components/checkout/payment-status-poller";
import { RetryPaymentButton } from "@/components/checkout/retry-payment-button";
import { formatPaise } from "@/lib/money";
import { getOrderByAccessToken } from "@/services/order.service";
import { getPublicSettings } from "@/services/content.service";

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
  const [order, settings] = await Promise.all([
    getOrderByAccessToken(token),
    getPublicSettings(),
  ]);
  if (!order) notFound();

  const isPending = order.orderStatus === "PENDING_PAYMENT";
  const reservationLive =
    isPending && order.reservationExpiresAt && order.reservationExpiresAt > new Date();
  const isPaid = order.paymentStatus === "SUCCESS";

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <Script
        src="https://checkout.razorpay.com/v1/checkout.js"
        strategy="afterInteractive"
      />
      <PaymentStatusPoller token={token} orderStatus={order.orderStatus} />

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

      {isPending && reservationLive && order.reservationExpiresAt && (
        <div className="mt-4 flex flex-col gap-3">
          <ReservationCountdown expiresAt={order.reservationExpiresAt.toISOString()} />
          <p className="text-sm text-[var(--color-ink-text)]/70">
            We&apos;re confirming your payment — if it doesn&apos;t update in a few
            seconds, use the button below to pay.
          </p>
          <RetryPaymentButton
            accessToken={token}
            brandName={settings.brandName}
            customerName={order.customerName}
            customerEmail={order.customerEmail}
            customerPhone={order.customerPhone}
          />
        </div>
      )}

      {isPending && !reservationLive && (
        <p className="mt-4 text-sm text-[var(--color-error)]">
          This order&apos;s reservation has expired and it can no longer be paid for.
        </p>
      )}

      {isPaid && (
        <p className="mt-4">
          <Link
            href={`/orders/${token}/receipt`}
            className="text-sm text-[var(--color-cocoa-dark)] underline underline-offset-4"
          >
            View printable receipt
          </Link>
        </p>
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
        <p className="mt-2">
          <Link
            href={`/orders/${token}/calendar.ics`}
            className="text-sm text-[var(--color-cocoa-dark)] underline underline-offset-4"
          >
            Add to calendar
          </Link>
        </p>

        {isPaid && (
          <div className="mt-4">
            <p className="mb-2 text-sm font-medium text-[var(--color-ink-text)]">
              Show this QR code at pickup
            </p>
            {/* eslint-disable-next-line @next/next/no-img-element -- dynamically generated PNG, not an optimizable static asset */}
            <img
              src={`/api/orders/${token}/qr.png`}
              alt="Pickup QR code"
              width={160}
              height={160}
              className="rounded-[var(--radius-brand)] border border-[var(--color-cocoa-dark)]/10"
            />
          </div>
        )}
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

      <p className="mt-8 text-xs text-[var(--color-ink-text)]/70">
        Save this page&apos;s link to check your order status later.
      </p>
    </div>
  );
}
