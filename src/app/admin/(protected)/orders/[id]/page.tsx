import type { Metadata } from "next";
import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { AuthError, requireCapability } from "@/lib/auth/require-role";
import { getOrderDetail, OrderActionError } from "@/services/admin/order.service";
import { formatPaise } from "@/lib/money";
import { OrderActionPanel } from "@/components/admin/order-action-panel";

export const metadata: Metadata = { title: "Order detail" };

export default async function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  try {
    await requireCapability("orders.view");
  } catch (error) {
    if (error instanceof AuthError) redirect("/admin/login");
    throw error;
  }

  const { id } = await params;
  let order;
  try {
    order = await getOrderDetail(id);
  } catch (error) {
    if (error instanceof OrderActionError) notFound();
    throw error;
  }

  const hasFailedConfirmationEmail = order.emailLogs.some(
    (log) => log.template === "ORDER_CONFIRMED" && log.status === "FAILED",
  );

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--color-cocoa-dark)]">
            {order.orderNumber}
          </h1>
          <p className="text-sm text-[var(--color-ink-text)]/60">
            {order.customerName} — {order.customerEmail} — {order.customerPhone}
          </p>
        </div>
        <Link
          href={`/admin/orders/${order.id}/slip`}
          className="rounded-full border border-[var(--color-cocoa-dark)]/30 px-4 py-2 text-sm font-medium text-[var(--color-cocoa-dark)]"
        >
          Print pickup slip
        </Link>
      </div>

      <OrderActionPanel
        orderId={order.id}
        orderStatus={order.orderStatus}
        paymentStatus={order.paymentStatus}
        hasFailedConfirmationEmail={hasFailedConfirmationEmail}
      />

      <div className="rounded-[var(--radius-brand)] bg-white p-5 shadow-[var(--shadow-brand)]">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-[var(--color-ink-text)]/60">
          Items
        </h2>
        <table className="w-full text-sm">
          <tbody>
            {order.items.map((item) => (
              <tr key={item.id} className="border-b border-[var(--color-cocoa-dark)]/5">
                <td className="py-2">
                  {item.nameSnapshot} ({item.variantSnapshot})
                </td>
                <td className="py-2 text-right">× {item.quantity}</td>
                <td className="py-2 text-right">{formatPaise(item.lineTotalPaise)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-3 text-right font-semibold">{formatPaise(order.totalPaise)}</p>
      </div>

      <div className="rounded-[var(--radius-brand)] bg-white p-5 shadow-[var(--shadow-brand)]">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-[var(--color-ink-text)]/60">
          Pickup
        </h2>
        <p className="text-sm">
          {order.pickupLocation.name} —{" "}
          {order.pickupDateSnapshot.toISOString().slice(0, 10)},{" "}
          {order.pickupStartSnapshot}–{order.pickupEndSnapshot}
        </p>
      </div>

      <div className="rounded-[var(--radius-brand)] bg-white p-5 shadow-[var(--shadow-brand)]">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-[var(--color-ink-text)]/60">
          History
        </h2>
        <ul className="space-y-2 text-sm">
          {order.statusHistory.map((entry) => (
            <li
              key={entry.id}
              className="border-b border-[var(--color-cocoa-dark)]/5 pb-2"
            >
              <span className="font-medium">{entry.toStatus}</span>
              {entry.changedByAdmin && <> — {entry.changedByAdmin.name}</>}
              {entry.note && <> — {entry.note}</>}
              <span className="ml-2 text-[var(--color-ink-text)]/40">
                {entry.createdAt.toISOString()}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="rounded-[var(--radius-brand)] bg-white p-5 shadow-[var(--shadow-brand)]">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-[var(--color-ink-text)]/60">
          Emails
        </h2>
        <ul className="space-y-1 text-sm">
          {order.emailLogs.map((log) => (
            <li key={log.id}>
              {log.template} — {log.status} — {log.toEmail}
            </li>
          ))}
          {order.emailLogs.length === 0 && (
            <p className="text-[var(--color-ink-text)]/50">No emails sent yet.</p>
          )}
        </ul>
      </div>
    </div>
  );
}
