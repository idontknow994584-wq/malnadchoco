import type { Metadata } from "next";
import { CartLineItem } from "@/components/cart/cart-line-item";
import { EmptyState } from "@/components/ui/empty-state";
import { LinkButton } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatPaise } from "@/lib/money";
import { getCartTotals, getCurrentCart } from "@/services/cart.service";
import { getPublicSettings } from "@/services/content.service";

export const metadata: Metadata = { title: "Your Cart" };

export default async function CartPage() {
  const settings = await getPublicSettings();
  const cart = await getCurrentCart();
  const totals = cart
    ? await getCartTotals(cart.id, settings.maxQuantityPerLine)
    : { lines: [], subtotalPaise: 0, taxPaise: 0, totalPaise: 0, itemCount: 0 };

  const hasIssues = totals.lines.some(
    (line) => !line.isActive || (line.trackInventory && line.stockQuantity <= 0),
  );
  const belowMinimum =
    totals.subtotalPaise < settings.minimumOrderPaise && totals.lines.length > 0;

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <h1 className="mb-6 font-[family-name:var(--font-heading)] text-3xl font-semibold text-[var(--color-ink-text)]">
        Your Cart
      </h1>

      {totals.lines.length === 0 ? (
        <EmptyState
          title="Your cart is empty"
          description="Add some chocolates to get started."
          action={<LinkButton href="/products">Shop all chocolates</LinkButton>}
        />
      ) : (
        <>
          <ul>
            {totals.lines.map((line) => (
              <CartLineItem key={line.id} line={line} />
            ))}
          </ul>

          <div className="mt-6 flex flex-col gap-2 border-t border-[var(--color-cocoa-dark)]/10 pt-4">
            <div className="flex justify-between text-sm text-[var(--color-ink-text)]/70">
              <span>Subtotal</span>
              <span>{formatPaise(totals.subtotalPaise)}</span>
            </div>
            <p className="text-xs text-[var(--color-ink-text)]/70">
              Inclusive of GST where applicable.
            </p>
            <div className="flex justify-between text-lg font-semibold text-[var(--color-cocoa-dark)]">
              <span>Total</span>
              <span>{formatPaise(totals.totalPaise)}</span>
            </div>
          </div>

          {belowMinimum && (
            <p className="mt-4">
              <Badge tone="warning">
                Minimum order is {formatPaise(settings.minimumOrderPaise)} — add more
                items to check out
              </Badge>
            </p>
          )}
          {hasIssues && (
            <p className="mt-4">
              <Badge tone="error">
                Some items need attention before you can check out — see above
              </Badge>
            </p>
          )}

          <div className="mt-6">
            <LinkButton
              href="/checkout"
              size="lg"
              className={
                hasIssues || belowMinimum ? "pointer-events-none opacity-50" : ""
              }
              aria-disabled={hasIssues || belowMinimum}
            >
              Proceed to Checkout
            </LinkButton>
          </div>
        </>
      )}
    </div>
  );
}
