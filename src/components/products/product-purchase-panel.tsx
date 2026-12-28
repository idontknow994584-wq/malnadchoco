"use client";

import { useRouter } from "next/navigation";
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
  const router = useRouter();
  const [variantId, setVariantId] = useState(variants[0]?.id);
  const [quantity, setQuantity] = useState(1);
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const variant = variants.find((v) => v.id === variantId) ?? variants[0];

  async function handleAddToCart() {
    if (!variant) return;
    setStatus("loading");
    setErrorMessage(null);
    try {
      const response = await fetch("/api/cart/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ variantId: variant.id, quantity }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.error?.message ?? "Couldn't add this item to your cart.");
      }
      setStatus("idle");
      router.refresh();
      router.push("/cart");
    } catch (error) {
      setStatus("error");
      setErrorMessage(error instanceof Error ? error.message : "Something went wrong.");
    }
  }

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
        disabled={soldOut || status === "loading"}
        className="w-full sm:w-auto"
        onClick={handleAddToCart}
      >
        {status === "loading" ? "Adding..." : "Add to Cart"}
      </Button>
      {errorMessage && (
        <p role="alert" className="text-sm text-[var(--color-error)]">
          {errorMessage}
        </p>
      )}

      <p className="text-sm text-[var(--color-ink-text)]/70">
        Pickup only. Choose your slot at checkout.
      </p>
    </div>
  );
}
