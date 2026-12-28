import { ProductGrid } from "@/components/products/product-grid";
import type { ProductCard } from "@/services/catalog.service";

export function ProductSection({
  title,
  products,
}: {
  title: string;
  products: ProductCard[];
}) {
  if (products.length === 0) return null;

  return (
    <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <h2 className="mb-6 font-[family-name:var(--font-heading)] text-2xl font-semibold text-[var(--color-ink-text)]">
        {title}
      </h2>
      <ProductGrid products={products} />
    </section>
  );
}
