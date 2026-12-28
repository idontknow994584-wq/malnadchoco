import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthError, requireCapability } from "@/lib/auth/require-role";
import { listOrders } from "@/services/admin/order.service";
import { formatPaise } from "@/lib/money";
import type { OrderStatus } from "@prisma/client";

export const metadata: Metadata = { title: "Orders" };

const STATUSES: OrderStatus[] = [
  "PENDING_PAYMENT",
  "CONFIRMED",
  "PREPARING",
  "READY_FOR_PICKUP",
  "COLLECTED",
  "CANCELLED",
  "EXPIRED",
];

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; search?: string }>;
}) {
  try {
    await requireCapability("orders.view");
  } catch (error) {
    if (error instanceof AuthError) redirect("/admin/login");
    throw error;
  }

  const { status, search } = await searchParams;
  const orders = await listOrders({
    status: status as OrderStatus | undefined,
    search,
  });

  return (
    <div>
      <h1 className="mb-6 text-2xl font-semibold text-[var(--color-cocoa-dark)]">
        Orders
      </h1>

      <form className="mb-6 flex flex-wrap gap-3" method="get">
        <input
          name="search"
          aria-label="Search orders"
          defaultValue={search}
          placeholder="Search order #, name, email, phone"
          className="rounded-[var(--radius-brand)] border border-[var(--color-cocoa-dark)]/20 px-3 py-2 text-sm"
        />
        <select
          name="status"
          aria-label="Filter by status"
          defaultValue={status ?? ""}
          className="rounded-[var(--radius-brand)] border border-[var(--color-cocoa-dark)]/20 px-3 py-2 text-sm"
        >
          <option value="">All statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="rounded-full bg-[var(--color-cocoa-dark)] px-5 py-2 text-sm font-semibold text-white"
        >
          Filter
        </button>
      </form>

      <div className="overflow-x-auto rounded-[var(--radius-brand)] bg-white shadow-[var(--shadow-brand)]">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[var(--color-cocoa-dark)]/10 text-left text-[var(--color-ink-text)]/60">
              <th className="px-4 py-3">Order #</th>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Pickup</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Total</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => (
              <tr key={order.id} className="border-b border-[var(--color-cocoa-dark)]/5">
                <td className="px-4 py-3">
                  <Link
                    href={`/admin/orders/${order.id}`}
                    className="font-medium text-[var(--color-cocoa-dark)] underline"
                  >
                    {order.orderNumber}
                  </Link>
                </td>
                <td className="px-4 py-3">{order.customerName}</td>
                <td className="px-4 py-3">
                  {order.pickupLocation.name} —{" "}
                  {order.pickupDateSnapshot.toISOString().slice(0, 10)}
                </td>
                <td className="px-4 py-3">{order.orderStatus}</td>
                <td className="px-4 py-3">{formatPaise(order.totalPaise)}</td>
              </tr>
            ))}
            {orders.length === 0 && (
              <tr>
                <td
                  colSpan={5}
                  className="px-4 py-8 text-center text-[var(--color-ink-text)]/70"
                >
                  No orders match these filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
