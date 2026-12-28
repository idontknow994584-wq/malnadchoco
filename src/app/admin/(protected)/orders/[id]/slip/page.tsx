import type { Metadata } from "next";
import { redirect, notFound } from "next/navigation";
import { AuthError, requireCapability } from "@/lib/auth/require-role";
import { getOrderDetail, OrderActionError } from "@/services/admin/order.service";
import { PrintButton } from "@/components/checkout/print-button";

export const metadata: Metadata = { title: "Pickup slip" };

/** A packing-list style slip for staff to print while preparing an order — no pricing, just what to pack and when it's due. */
export default async function PickupSlipPage({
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

  return (
    <div className="mx-auto max-w-xl px-4 py-6 print:px-0 print:py-0">
      <div className="mb-4 flex justify-end print:hidden">
        <PrintButton />
      </div>
      <div className="rounded-[var(--radius-brand)] border border-[var(--color-cocoa-dark)]/10 p-6 print:border-0 print:p-0">
        <p className="text-xs uppercase tracking-wide text-[var(--color-ink-text)]/50">
          Pickup slip
        </p>
        <h1 className="text-2xl font-semibold">{order.orderNumber}</h1>
        <p className="mt-1 text-sm">{order.customerName}</p>
        <p className="text-sm text-[var(--color-ink-text)]/70">
          {order.pickupLocation.name} —{" "}
          {order.pickupDateSnapshot.toISOString().slice(0, 10)},{" "}
          {order.pickupStartSnapshot}–{order.pickupEndSnapshot}
        </p>
        {order.customerNotes && (
          <p className="mt-2 text-sm italic">Customer note: {order.customerNotes}</p>
        )}

        <table className="mt-5 w-full text-sm">
          <thead>
            <tr className="border-b border-[var(--color-cocoa-dark)]/10 text-left">
              <th className="py-2">Item</th>
              <th className="py-2 text-right">Qty</th>
            </tr>
          </thead>
          <tbody>
            {order.items.map((item) => (
              <tr key={item.id} className="border-b border-[var(--color-cocoa-dark)]/5">
                <td className="py-2">
                  {item.nameSnapshot} ({item.variantSnapshot})
                </td>
                <td className="py-2 text-right">{item.quantity}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
