import Link from "next/link";
import type { Category } from "@prisma/client";
import type { ProductSort } from "@/services/catalog.service";

const sortOptions: { value: ProductSort; label: string }[] = [
  { value: "newest", label: "Newest" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "price_desc", label: "Price: high to low" },
  { value: "popular", label: "Popularity" },
];

function buildHref(
  base: string,
  current: Record<string, string | undefined>,
  changes: Record<string, string | undefined>,
) {
  const params = new URLSearchParams();
  const merged = { ...current, ...changes, page: undefined };
  for (const [key, value] of Object.entries(merged)) {
    if (value) params.set(key, value);
  }
  const query = params.toString();
  return query ? `${base}?${query}` : base;
}

export function CatalogueFilters({
  categories,
  current,
  basePath = "/products",
}: {
  categories: Category[];
  current: {
    category?: string;
    dietary?: string;
    sort?: string;
    minPrice?: string;
    maxPrice?: string;
  };
  /** Where dietary/sort links stay (e.g. "/products", "/categories/dark-chocolate", "/search"). */
  basePath?: string;
}) {
  return (
    <div className="flex flex-col gap-6 text-sm">
      <div>
        <h2 className="mb-2 font-semibold text-[var(--color-ink-text)]">Category</h2>
        <ul className="flex flex-wrap gap-2 lg:flex-col">
          <li>
            <Link
              href="/products"
              className={`rounded-full border px-3 py-1 ${!current.category ? "border-[var(--color-cocoa-dark)] bg-[var(--color-cocoa-dark)] text-white" : "border-[var(--color-cocoa-dark)]/20"}`}
            >
              All
            </Link>
          </li>
          {categories.map((category) => (
            <li key={category.id}>
              <Link
                href={`/categories/${category.slug}`}
                className={`rounded-full border px-3 py-1 ${current.category === category.slug ? "border-[var(--color-cocoa-dark)] bg-[var(--color-cocoa-dark)] text-white" : "border-[var(--color-cocoa-dark)]/20"}`}
              >
                {category.name}
              </Link>
            </li>
          ))}
        </ul>
      </div>

      <div>
        <h2 className="mb-2 font-semibold text-[var(--color-ink-text)]">Dietary</h2>
        <ul className="flex flex-wrap gap-2">
          {[
            { value: undefined, label: "All" },
            { value: "VEG", label: "Veg" },
            { value: "NON_VEG", label: "Non-veg" },
          ].map((opt) => (
            <li key={opt.label}>
              <Link
                href={buildHref(basePath, current, { dietary: opt.value })}
                className={`rounded-full border px-3 py-1 ${current.dietary === opt.value || (!current.dietary && !opt.value) ? "border-[var(--color-cocoa-dark)] bg-[var(--color-cocoa-dark)] text-white" : "border-[var(--color-cocoa-dark)]/20"}`}
              >
                {opt.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>

      <div>
        <h2 className="mb-2 font-semibold text-[var(--color-ink-text)]">Sort by</h2>
        <ul className="flex flex-col gap-1">
          {sortOptions.map((opt) => (
            <li key={opt.value}>
              <Link
                href={buildHref(basePath, current, { sort: opt.value })}
                className={
                  current.sort === opt.value
                    ? "font-semibold text-[var(--color-cocoa-dark)]"
                    : "text-[var(--color-ink-text)]/70"
                }
              >
                {opt.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
