import Image from "next/image";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { formatPaise } from "@/lib/money";
import type { ProductCard as ProductCardData } from "@/services/catalog.service";

export function ProductCard({ product }: { product: ProductCardData }) {
  return (
    <Link
      href={`/products/${product.slug}`}
      className="group flex flex-col overflow-hidden rounded-[var(--radius-brand)] shadow-[var(--shadow-brand)] transition-transform hover:-translate-y-1"
    >
      <div className="relative aspect-square w-full overflow-hidden bg-[var(--color-cream-bg)]">
        {product.imageUrl ? (
          <Image
            src={product.imageUrl}
            alt={product.imageAlt}
            fill
            sizes="(min-width: 1024px) 23vw, (min-width: 640px) 45vw, 90vw"
            className="object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-sm text-[var(--color-ink-text)]/40">
            No image
          </div>
        )}
        {product.soldOut && (
          <span className="absolute left-2 top-2">
            <Badge tone="error">Sold out</Badge>
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1 bg-white p-4">
        <span className="text-xs uppercase tracking-wide text-[var(--color-ink-text)]/50">
          {product.categoryName}
        </span>
        <h3 className="font-medium text-[var(--color-ink-text)]">{product.name}</h3>
        <div className="mt-auto flex items-center justify-between pt-2">
          <span className="font-semibold text-[var(--color-cocoa-dark)]">
            {product.startingPricePaise != null
              ? `From ${formatPaise(product.startingPricePaise)}`
              : "Price unavailable"}
          </span>
          <Badge tone={product.dietaryMark === "VEG" ? "success" : "warning"}>
            {product.dietaryMark === "VEG" ? "Veg" : "Non-veg"}
          </Badge>
        </div>
      </div>
    </Link>
  );
}
