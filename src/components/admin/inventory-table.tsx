"use client";

import { useRouter } from "next/navigation";
import { Fragment, useState } from "react";
import { Badge } from "@/components/ui/badge";
import type { Prisma } from "@prisma/client";

type VariantWithProduct = Prisma.ProductVariantGetPayload<{
  include: { product: true };
}> & {
  unitsSold: number;
};

export function InventoryTable({ variants }: { variants: VariantWithProduct[] }) {
  const router = useRouter();
  const [adjustingId, setAdjustingId] = useState<string | null>(null);
  const [delta, setDelta] = useState("");
  const [note, setNote] = useState("");
  const [sellingId, setSellingId] = useState<string | null>(null);
  const [quantity, setQuantity] = useState("");
  const [saleNote, setSaleNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function openAdjust(variantId: string) {
    setSellingId(null);
    setError(null);
    setAdjustingId(adjustingId === variantId ? null : variantId);
  }

  function openSale(variantId: string) {
    setAdjustingId(null);
    setError(null);
    setSellingId(sellingId === variantId ? null : variantId);
  }

  async function submitAdjustment(variantId: string) {
    const deltaNum = Number(delta);
    if (!Number.isInteger(deltaNum) || deltaNum === 0) {
      setError("Enter a non-zero whole number.");
      return;
    }
    if (!note.trim()) {
      setError("A reason is required.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch(`/api/admin/inventory/${variantId}/adjust`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ delta: deltaNum, note }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.error?.message ?? "Couldn't adjust stock.");
      }
      setAdjustingId(null);
      setDelta("");
      setNote("");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  }

  async function submitSale(variantId: string) {
    const quantityNum = Number(quantity);
    if (!Number.isInteger(quantityNum) || quantityNum <= 0) {
      setError("Enter how many units were sold (a positive whole number).");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch(`/api/admin/inventory/${variantId}/sale`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quantity: quantityNum, note: saleNote || undefined }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.error?.message ?? "Couldn't record that sale.");
      }
      setSellingId(null);
      setQuantity("");
      setSaleNote("");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="border-b border-[var(--color-cocoa-dark)]/10 text-left text-xs uppercase text-[var(--color-ink-text)]/70">
          <th className="py-2">Product</th>
          <th className="py-2">Variant</th>
          <th className="py-2">SKU</th>
          <th className="py-2">Stock</th>
          <th className="py-2">Sold</th>
          <th className="py-2"></th>
        </tr>
      </thead>
      <tbody>
        {variants.map((variant) => {
          const low = variant.stockQuantity <= variant.lowStockThreshold;
          return (
            <Fragment key={variant.id}>
              <tr className="border-b border-[var(--color-cocoa-dark)]/5">
                <td className="py-2">{variant.product.name}</td>
                <td className="py-2">{variant.name}</td>
                <td className="py-2 text-[var(--color-ink-text)]/60">{variant.sku}</td>
                <td className="py-2">
                  {variant.stockQuantity}
                  {low && (
                    <span className="ml-2">
                      <Badge tone="warning">Low</Badge>
                    </span>
                  )}
                </td>
                <td className="py-2">{variant.unitsSold}</td>
                <td className="py-2 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => openSale(variant.id)}
                    className="mr-3 text-xs underline underline-offset-4"
                  >
                    Record sale
                  </button>
                  <button
                    type="button"
                    onClick={() => openAdjust(variant.id)}
                    className="text-xs underline underline-offset-4"
                  >
                    Adjust
                  </button>
                </td>
              </tr>
              {sellingId === variant.id && (
                <tr key={`${variant.id}-sale`} className="bg-[var(--color-cream-bg)]">
                  <td colSpan={6} className="p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="number"
                        min={1}
                        placeholder="Quantity sold"
                        value={quantity}
                        onChange={(e) => setQuantity(e.target.value)}
                        className="w-32 rounded-[var(--radius-brand)] border border-[var(--color-cocoa-dark)]/20 px-2 py-1"
                      />
                      <input
                        type="text"
                        placeholder="Note (optional, e.g. in-person sale)"
                        value={saleNote}
                        onChange={(e) => setSaleNote(e.target.value)}
                        className="flex-1 rounded-[var(--radius-brand)] border border-[var(--color-cocoa-dark)]/20 px-2 py-1"
                      />
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => submitSale(variant.id)}
                        className="rounded-[var(--radius-brand)] bg-[var(--color-cocoa-dark)] px-3 py-1 text-white"
                      >
                        Save
                      </button>
                    </div>
                    {error && (
                      <p role="alert" className="mt-1 text-xs text-[var(--color-error)]">
                        {error}
                      </p>
                    )}
                  </td>
                </tr>
              )}
              {adjustingId === variant.id && (
                <tr key={`${variant.id}-form`} className="bg-[var(--color-cream-bg)]">
                  <td colSpan={6} className="p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="number"
                        placeholder="+/- amount"
                        value={delta}
                        onChange={(e) => setDelta(e.target.value)}
                        className="w-28 rounded-[var(--radius-brand)] border border-[var(--color-cocoa-dark)]/20 px-2 py-1"
                      />
                      <input
                        type="text"
                        placeholder="Reason (required)"
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        className="flex-1 rounded-[var(--radius-brand)] border border-[var(--color-cocoa-dark)]/20 px-2 py-1"
                      />
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => submitAdjustment(variant.id)}
                        className="rounded-[var(--radius-brand)] bg-[var(--color-cocoa-dark)] px-3 py-1 text-white"
                      >
                        Save
                      </button>
                    </div>
                    {error && (
                      <p role="alert" className="mt-1 text-xs text-[var(--color-error)]">
                        {error}
                      </p>
                    )}
                  </td>
                </tr>
              )}
            </Fragment>
          );
        })}
      </tbody>
    </table>
  );
}
