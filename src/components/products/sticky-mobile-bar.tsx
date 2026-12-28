import { formatPaise } from "@/lib/money";

export function StickyMobileBar({
  startingPricePaise,
}: {
  startingPricePaise: number | null;
}) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-4 border-t border-[var(--color-cocoa-dark)]/10 bg-white p-4 shadow-[0_-4px_16px_rgba(0,0,0,0.08)] sm:hidden">
      <span className="font-semibold text-[var(--color-cocoa-dark)]">
        {startingPricePaise != null ? formatPaise(startingPricePaise) : "—"}
      </span>
      <a
        href="#buy-box"
        className="flex h-11 flex-1 items-center justify-center rounded-[var(--radius-brand)] bg-[var(--color-cocoa-dark)] font-medium text-[var(--color-cream-bg)]"
      >
        Add to Cart
      </a>
    </div>
  );
}
