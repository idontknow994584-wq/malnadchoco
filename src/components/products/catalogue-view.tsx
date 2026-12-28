import { CatalogueFilters } from "@/components/products/catalogue-filters";
import { PriceFilterForm } from "@/components/products/price-filter-form";
import { ProductGrid } from "@/components/products/product-grid";
import { Pagination } from "@/components/products/pagination";
import { EmptyState } from "@/components/ui/empty-state";
import type { Category } from "@prisma/client";
import type { ProductListResult } from "@/services/catalog.service";

/** Shared grid+filters body for /products, /categories/[slug] and /search. */
export function CatalogueView({
  title,
  categories,
  current,
  basePath,
  result,
  emptyMessage,
}: {
  title: string;
  categories: Category[];
  current: Record<string, string | undefined>;
  basePath: string;
  result: ProductListResult;
  emptyMessage?: string;
}) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <h1 className="mb-6 font-[family-name:var(--font-heading)] text-3xl font-semibold text-[var(--color-ink-text)]">
        {title}
      </h1>

      <div className="grid gap-8 lg:grid-cols-[220px_1fr]">
        <aside className="flex flex-col gap-8">
          <CatalogueFilters
            categories={categories}
            current={current}
            basePath={basePath}
          />
          <PriceFilterForm current={current} basePath={basePath} />
        </aside>

        <div>
          {result.products.length === 0 ? (
            <EmptyState
              title="No products found"
              description={
                emptyMessage ?? "Try clearing a filter or searching for something else."
              }
            />
          ) : (
            <>
              <p className="mb-4 text-sm text-[var(--color-ink-text)]/60">
                {result.totalCount} product{result.totalCount === 1 ? "" : "s"}
              </p>
              <ProductGrid products={result.products} />
              <Pagination
                basePath={basePath}
                currentParams={current}
                page={result.page}
                totalPages={result.totalPages}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
