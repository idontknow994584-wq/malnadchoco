import type { Metadata } from "next";
import { SearchBox } from "@/components/products/search-box";
import { CatalogueView } from "@/components/products/catalogue-view";
import { getActiveCategories, listProducts } from "@/services/catalog.service";

export const metadata: Metadata = {
  title: "Search",
};

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const { q, page } = await searchParams;

  const [categories, result] = await Promise.all([
    getActiveCategories(),
    listProducts({ q, page: page ? Number(page) : undefined }),
  ]);

  return (
    <div className="mx-auto max-w-6xl px-4 pt-10 sm:px-6">
      <div className="mb-6">
        <SearchBox defaultValue={q} />
      </div>
      <CatalogueView
        title={q ? `Results for "${q}"` : "Search"}
        categories={categories}
        current={{ q }}
        basePath="/search"
        result={result}
        emptyMessage={q ? "Try a different search term." : "Enter a search term above."}
      />
    </div>
  );
}
