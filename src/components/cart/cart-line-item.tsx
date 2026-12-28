"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { formatPaise } from "@/lib/money";
import type { CartLine } from "@/services/cart.service";

export function CartLineItem({ line }: { line: CartLine }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const soldOut = line.trackInventory && line.stockQuantity <= 0;
  const stockCapped = line.trackInventory && line.quantity > line.stockQuantity;

  async function updateQuantity(nextQuantity: number) {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/cart/items/${line.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quantity: nextQuantity }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.error?.message ?? "Couldn't update quantity.");
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/cart/items/${line.id}`, { method: "DELETE" });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.error?.message ?? "Couldn't remove this item.");
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setBusy(false);
    }
  }

  return (
    <li className="flex gap-4 border-b border-[var(--color-cocoa-dark)]/10 py-4">
      <Link
        href={`/products/${line.productSlug}`}
        className="relative h-20 w-20 flex-shrink-0 overflow-hidden rounded-[var(--radius-brand)] bg-[var(--color-cream-bg)]"
      >
        {line.imageUrl && (
          <Image src={line.imageUrl} alt="" fill className="object-cover" />
        )}
      </Link>

      <div className="flex flex-1 flex-col gap-1">
        <div className="flex items-start justify-between gap-2">
          <div>
            <Link
              href={`/products/${line.productSlug}`}
              className="font-medium text-[var(--color-ink-text)] hover:underline"
            >
              {line.productName}
            </Link>
            <p className="text-sm text-[var(--color-ink-text)]/60">{line.variantName}</p>
          </div>
          <span className="font-semibold text-[var(--color-cocoa-dark)]">
            {formatPaise(line.lineTotalPaise)}
          </span>
        </div>

        {!line.isActive && (
          <Badge tone="error">No longer available — please remove</Badge>
        )}
        {line.isActive && soldOut && (
          <Badge tone="error">Now sold out — please remove</Badge>
        )}
        {line.isActive && stockCapped && (
          <Badge tone="warning">Only {line.stockQuantity} left — reduce quantity</Badge>
        )}

        <div className="mt-2 flex items-center gap-3">
          <div className="flex items-center rounded-[var(--radius-brand)] border border-[var(--color-cocoa-dark)]/20">
            <button
              type="button"
              aria-label="Decrease quantity"
              disabled={busy || line.quantity <= 1}
              onClick={() => updateQuantity(line.quantity - 1)}
              className="flex h-9 w-9 items-center justify-center disabled:opacity-40"
            >
              −
            </button>
            <span className="w-8 text-center text-sm" aria-live="polite">
              {line.quantity}
            </span>
            <button
              type="button"
              aria-label="Increase quantity"
              disabled={busy || line.quantity >= line.maxQuantityPerLine}
              onClick={() => updateQuantity(line.quantity + 1)}
              className="flex h-9 w-9 items-center justify-center disabled:opacity-40"
            >
              +
            </button>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={remove}
            className="text-sm text-[var(--color-ink-text)]/60 underline underline-offset-4 hover:text-[var(--color-error)]"
          >
            Remove
          </button>
        </div>
        {error && (
          <p role="alert" className="text-xs text-[var(--color-error)]">
            {error}
          </p>
        )}
      </div>
    </li>
  );
}
