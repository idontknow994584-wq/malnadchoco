import type { Metadata } from "next";
import { CatalogueView } from "@/components/products/catalogue-view";
import {
  getActiveCategories,
  listProducts,
  type ProductSort,
} from "@/services/catalog.service";
import { rupeesToPaise } from "@/lib/money";

export const metadata: Metadata = {
  title: "Shop All Chocolates",
  description: "Browse our full range of handmade chocolates, available for pickup.",
};

const VALID_SORTS: ProductSort[] = ["newest", "price_asc", "price_desc", "popular"];

interface SearchParams {
  [key: string]: string | undefined;
  category?: string;
  dietary?: string;
  sort?: string;
  minPrice?: string;
  maxPrice?: string;
  q?: string;
  page?: string;
}

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const sort = VALID_SORTS.includes(params.sort as ProductSort)
    ? (params.sort as ProductSort)
    : undefined;

  const [categories, result] = await Promise.all([
    getActiveCategories(),
    listProducts({
      q: params.q,
      categorySlug: params.category,
      dietary:
        params.dietary === "VEG" || params.dietary === "NON_VEG"
          ? params.dietary
          : undefined,
      minPricePaise: params.minPrice ? rupeesToPaise(Number(params.minPrice)) : undefined,
      maxPricePaise: params.maxPrice ? rupeesToPaise(Number(params.maxPrice)) : undefined,
      sort,
      page: params.page ? Number(params.page) : undefined,
    }),
  ]);

  return (
    <CatalogueView
      title="Shop all chocolates"
      categories={categories}
      current={params}
      basePath="/products"
      result={result}
    />
  );
}
