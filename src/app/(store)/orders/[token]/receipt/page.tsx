import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { formatPaise } from "@/lib/money";
import { getOrderByAccessToken } from "@/services/order.service";
import { getPublicSettings } from "@/services/content.service";
import { PrintButton } from "@/components/checkout/print-button";

export const metadata: Metadata = { title: "Receipt" };

export default async function ReceiptPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const [order, settings] = await Promise.all([
    getOrderByAccessToken(token),
    getPublicSettings(),
  ]);
  if (!order || order.paymentStatus !== "SUCCESS") notFound();

  const isTaxInvoice = settings.gstEnabled;

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6 print:px-0 print:py-0">
      <div className="mb-6 flex items-center justify-between print:hidden">
        <h1 className="font-[family-name:var(--font-heading)] text-2xl font-semibold text-[var(--color-ink-text)]">
          {isTaxInvoice ? "Tax Invoice" : "Receipt"}
        </h1>
        <PrintButton />
      </div>

      <div className="rounded-[var(--radius-brand)] border border-[var(--color-cocoa-dark)]/10 p-6 print:border-0 print:p-0">
        <div className="mb-6 flex items-start justify-between">
          <div>
            <p className="font-[family-name:var(--font-heading)] text-xl font-semibold">
              {settings.brandName}
            </p>
            {settings.address && (
              <p className="text-sm text-[var(--color-ink-text)]/70">
                {settings.address}
              </p>
            )}
            {isTaxInvoice && (
              <p className="text-xs text-[var(--color-ink-text)]/60">
                GSTIN: {settings.gstin ?? "(not yet provided)"}
              </p>
            )}
            {settings.fssaiNumber && (
              <p className="text-xs text-[var(--color-ink-text)]/60">
                FSSAI Lic. No. {settings.fssaiNumber}
              </p>
            )}
          </div>
          <div className="text-right text-sm">
            <p className="font-semibold">{order.orderNumber}</p>
            <p className="text-[var(--color-ink-text)]/60">
              {order.createdAt.toISOString().slice(0, 10)}
            </p>
          </div>
        </div>

        <div className="mb-6 text-sm">
          <p className="font-semibold">Billed to</p>
          <p>{order.customerName}</p>
          <p className="text-[var(--color-ink-text)]/70">{order.customerPhone}</p>
          <p className="text-[var(--color-ink-text)]/70">{order.customerEmail}</p>
        </div>

        <table className="mb-6 w-full text-sm">
          <thead>
            <tr className="border-b border-[var(--color-cocoa-dark)]/10 text-left">
              <th className="py-2">Item</th>
              <th className="py-2 text-right">Qty</th>
              <th className="py-2 text-right">Unit price</th>
              {isTaxInvoice && <th className="py-2 text-right">GST</th>}
              <th className="py-2 text-right">Total</th>
            </tr>
          </thead>
          <tbody>
            {order.items.map((item) => (
              <tr key={item.id} className="border-b border-[var(--color-cocoa-dark)]/5">
                <td className="py-2">
                  {item.nameSnapshot} ({item.variantSnapshot})
                </td>
                <td className="py-2 text-right">{item.quantity}</td>
                <td className="py-2 text-right">{formatPaise(item.unitPricePaise)}</td>
                {isTaxInvoice && (
                  <td className="py-2 text-right">
                    {(item.gstRateBpsSnapshot / 100).toFixed(1)}%
                  </td>
                )}
                <td className="py-2 text-right">{formatPaise(item.lineTotalPaise)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="ml-auto flex max-w-xs flex-col gap-1 text-sm">
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span>{formatPaise(order.subtotalPaise)}</span>
          </div>
          <div className="flex justify-between text-[var(--color-ink-text)]/60">
            <span>{isTaxInvoice ? "GST (included)" : "Tax (inclusive)"}</span>
            <span>{formatPaise(order.taxPaise)}</span>
          </div>
          <div className="flex justify-between border-t border-[var(--color-cocoa-dark)]/10 pt-1 font-semibold">
            <span>Total paid</span>
            <span>{formatPaise(order.totalPaise)}</span>
          </div>
        </div>

        <p className="mt-8 text-xs text-[var(--color-ink-text)]/70">
          Prices are inclusive of GST where applicable.
        </p>
      </div>
    </div>
  );
}
