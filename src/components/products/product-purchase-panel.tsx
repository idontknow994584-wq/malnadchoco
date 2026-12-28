"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatPaise } from "@/lib/money";

export interface VariantOption {
  id: string;
  name: string;
  flavour: string | null;
  pricePaise: number;
  mrpPaise: number | null;
  stockQuantity: number;
  trackInventory: boolean;
  lowStockThreshold: number;
}

export function ProductPurchasePanel({
  variants,
  maxQuantityPerLine,
}: {
  variants: VariantOption[];
  maxQuantityPerLine: number;
}) {
  const [variantId, setVariantId] = useState(variants[0]?.id);
  const [quantity, setQuantity] = useState(1);
  const variant = variants.find((v) => v.id === variantId) ?? variants[0];

  if (!variant) {
    return (
      <p className="text-sm text-[var(--color-ink-text)]/60">Currently unavailable.</p>
    );
  }

  const soldOut = variant.trackInventory && variant.stockQuantity <= 0;
  const lowStock =
    !soldOut &&
    variant.trackInventory &&
    variant.stockQuantity <= variant.lowStockThreshold;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-baseline gap-3">
        <span className="text-2xl font-semibold text-[var(--color-cocoa-dark)]">
          {formatPaise(variant.pricePaise)}
        </span>
        {variant.mrpPaise != null && variant.mrpPaise > variant.pricePaise && (
          <span className="text-sm text-[var(--color-ink-text)]/50 line-through">
            {formatPaise(variant.mrpPaise)}
          </span>
        )}
      </div>

      {variants.length > 1 && (
        <div>
          <h2 className="mb-2 text-sm font-semibold text-[var(--color-ink-text)]">
            Options
          </h2>
          <div className="flex flex-wrap gap-2">
            {variants.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setVariantId(v.id)}
                className={`rounded-full border px-3 py-1.5 text-sm ${
                  v.id === variant.id
                    ? "border-[var(--color-cocoa-dark)] bg-[var(--color-cocoa-dark)] text-white"
                    : "border-[var(--color-cocoa-dark)]/20"
                }`}
              >
                {v.name}
                {v.flavour ? ` · ${v.flavour}` : ""}
              </button>
            ))}
          </div>
        </div>
      )}

      <div>
        {soldOut ? (
          <Badge tone="error">Sold out</Badge>
        ) : lowStock ? (
          <Badge tone="warning">Only {variant.stockQuantity} left</Badge>
        ) : (
          <Badge tone="success">In stock</Badge>
        )}
      </div>

      <div className="flex items-center gap-3">
        <label htmlFor="quantity" className="sr-only">
          Quantity
        </label>
        <div className="flex items-center rounded-[var(--radius-brand)] border border-[var(--color-cocoa-dark)]/20">
          <button
            type="button"
            aria-label="Decrease quantity"
            disabled={soldOut || quantity <= 1}
            onClick={() => setQuantity((q) => Math.max(1, q - 1))}
            className="flex h-11 w-11 items-center justify-center text-lg disabled:opacity-40"
          >
            −
          </button>
          <span id="quantity" className="w-10 text-center" aria-live="polite">
            {quantity}
          </span>
          <button
            type="button"
            aria-label="Increase quantity"
            disabled={soldOut || quantity >= maxQuantityPerLine}
            onClick={() => setQuantity((q) => Math.min(maxQuantityPerLine, q + 1))}
            className="flex h-11 w-11 items-center justify-center text-lg disabled:opacity-40"
          >
            +
          </button>
        </div>
      </div>

      <Button
        size="lg"
        disabled
        className="w-full sm:w-auto"
        title="Cart arrives in Milestone 4"
      >
        Add to Cart
      </Button>
      <p className="text-xs text-[var(--color-ink-text)]/50">
        Cart and checkout are built in the next milestone — this button is a preview.
      </p>

      <p className="text-sm text-[var(--color-ink-text)]/70">
        Pickup only. Choose your slot at checkout.
      </p>
    </div>
  );
}
