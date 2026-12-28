import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CatalogueView } from "@/components/products/catalogue-view";
import {
  getActiveCategories,
  listProducts,
  type ProductSort,
} from "@/services/catalog.service";
import { rupeesToPaise } from "@/lib/money";
import { db } from "@/lib/db";

const VALID_SORTS: ProductSort[] = ["newest", "price_asc", "price_desc", "popular"];

interface SearchParams {
  [key: string]: string | undefined;
  dietary?: string;
  sort?: string;
  minPrice?: string;
  maxPrice?: string;
  page?: string;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const category = await db.category.findUnique({ where: { slug } });
  if (!category) return {};
  return {
    title: category.name,
    description: category.description ?? `Shop ${category.name} chocolates.`,
  };
}

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const { slug } = await params;
  const search = await searchParams;

  const category = await db.category.findUnique({ where: { slug, isActive: true } });
  if (!category) notFound();

  const sort = VALID_SORTS.includes(search.sort as ProductSort)
    ? (search.sort as ProductSort)
    : undefined;

  const [categories, result] = await Promise.all([
    getActiveCategories(),
    listProducts({
      categorySlug: slug,
      dietary:
        search.dietary === "VEG" || search.dietary === "NON_VEG"
          ? search.dietary
          : undefined,
      minPricePaise: search.minPrice ? rupeesToPaise(Number(search.minPrice)) : undefined,
      maxPricePaise: search.maxPrice ? rupeesToPaise(Number(search.maxPrice)) : undefined,
      sort,
      page: search.page ? Number(search.page) : undefined,
    }),
  ]);

  return (
    <CatalogueView
      title={category.name}
      categories={categories}
      current={{ ...search, category: slug }}
      basePath={`/categories/${slug}`}
      result={result}
    />
  );
}
