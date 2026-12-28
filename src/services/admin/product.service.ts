import { revalidateTag } from "next/cache";
import { db } from "@/lib/db";
import type { DietaryMark } from "@prisma/client";

function slugify(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export async function listProductsAdmin(filters: {
  q?: string;
  categoryId?: string;
  activeOnly?: boolean;
}) {
  return db.product.findMany({
    where: {
      deletedAt: null,
      ...(filters.activeOnly ? { isActive: true } : {}),
      ...(filters.categoryId ? { categoryId: filters.categoryId } : {}),
      ...(filters.q ? { name: { contains: filters.q, mode: "insensitive" } } : {}),
    },
    include: {
      category: true,
      variants: { where: { deletedAt: null }, orderBy: { sortOrder: "asc" } },
      images: { orderBy: { sortOrder: "asc" } },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function getProductAdmin(id: string) {
  return db.product.findUnique({
    where: { id },
    include: {
      category: true,
      variants: { where: { deletedAt: null }, orderBy: { sortOrder: "asc" } },
      images: { orderBy: { sortOrder: "asc" } },
    },
  });
}

export interface VariantInput {
  id?: string;
  name: string;
  sku: string;
  weightGrams?: number;
  flavour?: string;
  pricePaise: number;
  mrpPaise?: number;
  stockQuantity: number;
  trackInventory: boolean;
  lowStockThreshold: number;
  isActive: boolean;
  sortOrder: number;
}

export interface ProductInput {
  categoryId: string;
  name: string;
  slug?: string;
  shortDescription?: string;
  description?: string;
  ingredients?: string;
  allergens?: string;
  storageInstructions?: string;
  shelfLifeDays?: number;
  nutritionInfo?: string;
  dietaryMark: DietaryMark;
  gstRateBps: number;
  hsnCode?: string;
  isFeatured: boolean;
  isBestSeller: boolean;
  isActive: boolean;
  seoTitle?: string;
  seoDescription?: string;
  variants: VariantInput[];
}

export async function createProduct(input: ProductInput) {
  const product = await db.$transaction(async (tx) => {
    const product = await tx.product.create({
      data: {
        categoryId: input.categoryId,
        name: input.name,
        slug: input.slug?.trim() || slugify(input.name),
        shortDescription: input.shortDescription,
        description: input.description,
        ingredients: input.ingredients,
        allergens: input.allergens,
        storageInstructions: input.storageInstructions,
        shelfLifeDays: input.shelfLifeDays,
        nutritionInfo: input.nutritionInfo,
        dietaryMark: input.dietaryMark,
        gstRateBps: input.gstRateBps,
        hsnCode: input.hsnCode,
        isFeatured: input.isFeatured,
        isBestSeller: input.isBestSeller,
        isActive: input.isActive,
        seoTitle: input.seoTitle,
        seoDescription: input.seoDescription,
      },
    });

    for (const variant of input.variants) {
      await tx.productVariant.create({
        data: {
          productId: product.id,
          name: variant.name,
          sku: variant.sku,
          weightGrams: variant.weightGrams,
          flavour: variant.flavour,
          pricePaise: variant.pricePaise,
          mrpPaise: variant.mrpPaise,
          stockQuantity: variant.stockQuantity,
          trackInventory: variant.trackInventory,
          lowStockThreshold: variant.lowStockThreshold,
          isActive: variant.isActive,
          sortOrder: variant.sortOrder,
        },
      });
    }

    return product;
  });
  // The storefront caches this product's <title>/<meta description> (see generateMetadata
  // in the product page) since generateMetadata's own DB read is otherwise uncached under
  // Cache Components; revalidate so a newly created product's SEO metadata isn't stale.
  // { expire: 0 } (not "max") because this runs in a Route Handler, not a Server Action,
  // so updateTag's read-your-own-writes guarantee isn't available here.
  revalidateTag(`product-meta:${product.slug}`, { expire: 0 });
  return product;
}

/** Every price change is audit-logged by the caller (route handler) — this just diffs them. */
export function diffPriceChanges(
  existingVariants: { id: string; pricePaise: number }[],
  incomingVariants: VariantInput[],
): { variantId: string; from: number; to: number }[] {
  const changes: { variantId: string; from: number; to: number }[] = [];
  for (const incoming of incomingVariants) {
    if (!incoming.id) continue;
    const existing = existingVariants.find((v) => v.id === incoming.id);
    if (existing && existing.pricePaise !== incoming.pricePaise) {
      changes.push({
        variantId: incoming.id,
        from: existing.pricePaise,
        to: incoming.pricePaise,
      });
    }
  }
  return changes;
}

export async function updateProduct(id: string, input: ProductInput) {
  const product = await db.$transaction(async (tx) => {
    const product = await tx.product.update({
      where: { id },
      data: {
        categoryId: input.categoryId,
        name: input.name,
        ...(input.slug ? { slug: input.slug } : {}),
        shortDescription: input.shortDescription,
        description: input.description,
        ingredients: input.ingredients,
        allergens: input.allergens,
        storageInstructions: input.storageInstructions,
        shelfLifeDays: input.shelfLifeDays,
        nutritionInfo: input.nutritionInfo,
        dietaryMark: input.dietaryMark,
        gstRateBps: input.gstRateBps,
        hsnCode: input.hsnCode,
        isFeatured: input.isFeatured,
        isBestSeller: input.isBestSeller,
        isActive: input.isActive,
        seoTitle: input.seoTitle,
        seoDescription: input.seoDescription,
      },
    });

    const existingVariants = await tx.productVariant.findMany({
      where: { productId: id },
    });
    const incomingIds = new Set(input.variants.filter((v) => v.id).map((v) => v.id));

    // Variants removed from the form are soft-deleted, never hard-deleted
    // (Section 7: never hard-delete rows that may appear in past orders).
    for (const existing of existingVariants) {
      if (!incomingIds.has(existing.id) && !existing.deletedAt) {
        await tx.productVariant.update({
          where: { id: existing.id },
          data: { deletedAt: new Date(), isActive: false },
        });
      }
    }

    for (const variant of input.variants) {
      if (variant.id) {
        await tx.productVariant.update({
          where: { id: variant.id },
          data: {
            name: variant.name,
            sku: variant.sku,
            weightGrams: variant.weightGrams,
            flavour: variant.flavour,
            pricePaise: variant.pricePaise,
            mrpPaise: variant.mrpPaise,
            trackInventory: variant.trackInventory,
            lowStockThreshold: variant.lowStockThreshold,
            isActive: variant.isActive,
            sortOrder: variant.sortOrder,
          },
        });
      } else {
        await tx.productVariant.create({
          data: {
            productId: id,
            name: variant.name,
            sku: variant.sku,
            weightGrams: variant.weightGrams,
            flavour: variant.flavour,
            pricePaise: variant.pricePaise,
            mrpPaise: variant.mrpPaise,
            stockQuantity: variant.stockQuantity,
            trackInventory: variant.trackInventory,
            lowStockThreshold: variant.lowStockThreshold,
            isActive: variant.isActive,
            sortOrder: variant.sortOrder,
          },
        });
      }
    }

    return product;
  });
  revalidateTag(`product-meta:${product.slug}`, { expire: 0 });
  return product;
}

/** "Delete" means archive (Section 13.2) — never hard-delete a product that may appear in orders. */
export async function archiveProduct(id: string) {
  const product = await db.product.update({
    where: { id },
    data: { deletedAt: new Date(), isActive: false },
  });
  revalidateTag(`product-meta:${product.slug}`, { expire: 0 });
  return product;
}

export interface ImageInput {
  url: string;
  publicId: string;
  altText: string;
  sortOrder: number;
}

export async function setProductImages(productId: string, images: ImageInput[]) {
  const product = await db.$transaction(async (tx) => {
    await tx.productImage.deleteMany({ where: { productId } });
    for (const image of images) {
      await tx.productImage.create({ data: { productId, ...image } });
    }
    return tx.product.findUniqueOrThrow({
      where: { id: productId },
      select: { slug: true },
    });
  });
  revalidateTag(`product-meta:${product.slug}`, { expire: 0 });
}
