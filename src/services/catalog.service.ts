import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

/**
 * Catalogue reads for the storefront (Build Spec Section 11.3-11.4).
 * Route handlers and Server Components call into here rather than using
 * Prisma directly, per Section 5's "route handlers stay thin" rule.
 */

const PAGE_SIZE = 12;

export type ProductSort = "newest" | "price_asc" | "price_desc" | "popular";

export interface ListProductsFilters {
  q?: string;
  categorySlug?: string;
  minPricePaise?: number;
  maxPricePaise?: number;
  dietary?: "VEG" | "NON_VEG";
  featured?: boolean;
  sort?: ProductSort;
  page?: number;
}

const cardInclude = {
  images: { orderBy: { sortOrder: "asc" as const }, take: 1 },
  variants: {
    where: { isActive: true, deletedAt: null },
    orderBy: { sortOrder: "asc" as const },
  },
  category: true,
} satisfies Prisma.ProductInclude;

export type ProductCardData = Prisma.ProductGetPayload<{ include: typeof cardInclude }>;

function startingPricePaise(product: ProductCardData): number | null {
  if (product.variants.length === 0) return null;
  return Math.min(...product.variants.map((v) => v.pricePaise));
}

function isSoldOut(product: ProductCardData): boolean {
  if (product.variants.length === 0) return true;
  return product.variants.every((v) => v.trackInventory && v.stockQuantity <= 0);
}

export interface ProductCard {
  id: string;
  slug: string;
  name: string;
  dietaryMark: "VEG" | "NON_VEG";
  startingPricePaise: number | null;
  imageUrl: string | null;
  imageAlt: string;
  soldOut: boolean;
  categoryName: string;
}

function toCard(product: ProductCardData): ProductCard {
  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    dietaryMark: product.dietaryMark,
    startingPricePaise: startingPricePaise(product),
    imageUrl: product.images[0]?.url ?? null,
    imageAlt: product.images[0]?.altText ?? product.name,
    soldOut: isSoldOut(product),
    categoryName: product.category.name,
  };
}

export interface ProductListResult {
  products: ProductCard[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

/**
 * Popularity ("popular" sort) counts units sold from confirmed-or-later
 * orders. We approximate it with a raw aggregate on OrderItem joined
 * through Order, falling back to `newest` when there is no sales history
 * yet (a fresh install with only seed stock, no orders).
 */
async function getPopularityRanking(): Promise<Map<string, number>> {
  const rows = await db.orderItem.groupBy({
    by: ["productId"],
    _sum: { quantity: true },
    where: {
      order: {
        orderStatus: { notIn: ["PENDING_PAYMENT", "CANCELLED", "EXPIRED"] },
      },
    },
  });
  return new Map(rows.map((row) => [row.productId, row._sum.quantity ?? 0]));
}

export async function listProducts(
  filters: ListProductsFilters,
): Promise<ProductListResult> {
  const page = Math.max(1, filters.page ?? 1);

  const where: Prisma.ProductWhereInput = {
    isActive: true,
    deletedAt: null,
    ...(filters.categorySlug ? { category: { slug: filters.categorySlug } } : {}),
    ...(filters.dietary ? { dietaryMark: filters.dietary } : {}),
    ...(filters.featured ? { isFeatured: true } : {}),
    ...(filters.q
      ? {
          OR: [
            { name: { contains: filters.q, mode: "insensitive" } },
            { shortDescription: { contains: filters.q, mode: "insensitive" } },
            { category: { name: { contains: filters.q, mode: "insensitive" } } },
          ],
        }
      : {}),
  };

  // Price filtering happens on variant price, so filter by "has a variant
  // in range" at the product level, then every variant is still shown.
  if (filters.minPricePaise != null || filters.maxPricePaise != null) {
    where.variants = {
      some: {
        isActive: true,
        deletedAt: null,
        ...(filters.minPricePaise != null
          ? { pricePaise: { gte: filters.minPricePaise } }
          : {}),
        ...(filters.maxPricePaise != null
          ? { pricePaise: { lte: filters.maxPricePaise } }
          : {}),
      },
    };
  }

  const orderBy: Prisma.ProductOrderByWithRelationInput =
    filters.sort === "price_asc" || filters.sort === "price_desc"
      ? { createdAt: "desc" } // real price sort is applied client-side below (variant-level)
      : { createdAt: "desc" };

  const [rawProducts, totalCount] = await Promise.all([
    db.product.findMany({ where, include: cardInclude, orderBy }),
    db.product.count({ where }),
  ]);

  let cards = rawProducts.map(toCard);

  if (filters.sort === "price_asc" || filters.sort === "price_desc") {
    cards = cards.sort((a, b) => {
      const pa = a.startingPricePaise ?? Number.MAX_SAFE_INTEGER;
      const pb = b.startingPricePaise ?? Number.MAX_SAFE_INTEGER;
      return filters.sort === "price_asc" ? pa - pb : pb - pa;
    });
  } else if (filters.sort === "popular") {
    const popularity = await getPopularityRanking();
    cards = cards.sort(
      (a, b) => (popularity.get(b.id) ?? 0) - (popularity.get(a.id) ?? 0),
    );
  }

  const start = (page - 1) * PAGE_SIZE;
  const paged = cards.slice(start, start + PAGE_SIZE);

  return {
    products: paged,
    page,
    pageSize: PAGE_SIZE,
    totalCount,
    totalPages: Math.max(1, Math.ceil(totalCount / PAGE_SIZE)),
  };
}

export async function getBestSellers(limit = 8): Promise<ProductCard[]> {
  const products = await db.product.findMany({
    where: { isActive: true, deletedAt: null, isBestSeller: true },
    include: cardInclude,
    orderBy: { createdAt: "desc" },
    take: limit,
  });
  return products.map(toCard);
}

export async function getFeaturedProducts(limit = 8): Promise<ProductCard[]> {
  const products = await db.product.findMany({
    where: { isActive: true, deletedAt: null, isFeatured: true },
    include: cardInclude,
    orderBy: { createdAt: "desc" },
    take: limit,
  });
  return products.map(toCard);
}

export async function getActiveCategories() {
  return db.category.findMany({
    where: { isActive: true },
    orderBy: { sortOrder: "asc" },
  });
}

const detailInclude = {
  images: { orderBy: { sortOrder: "asc" as const } },
  variants: {
    where: { isActive: true, deletedAt: null },
    orderBy: { sortOrder: "asc" as const },
  },
  category: true,
} satisfies Prisma.ProductInclude;

export type ProductDetail = Prisma.ProductGetPayload<{ include: typeof detailInclude }>;

export async function getProductBySlug(slug: string): Promise<ProductDetail | null> {
  return db.product.findFirst({
    where: { slug, isActive: true, deletedAt: null },
    include: detailInclude,
  });
}

export async function getRelatedProducts(
  categoryId: string,
  excludeProductId: string,
  limit = 4,
): Promise<ProductCard[]> {
  const products = await db.product.findMany({
    where: {
      categoryId,
      isActive: true,
      deletedAt: null,
      id: { not: excludeProductId },
    },
    include: cardInclude,
    take: limit,
  });
  return products.map(toCard);
}

export async function searchProducts(query: string, limit = 8): Promise<ProductCard[]> {
  if (!query.trim()) return [];
  const products = await db.product.findMany({
    where: {
      isActive: true,
      deletedAt: null,
      OR: [
        { name: { contains: query, mode: "insensitive" } },
        { category: { name: { contains: query, mode: "insensitive" } } },
      ],
    },
    include: cardInclude,
    take: limit,
  });
  return products.map(toCard);
}
