import { parse } from "csv-parse/sync";
import { db } from "@/lib/db";
import { rupeesToPaise } from "@/lib/money";

/** Build Spec Section 13.2: CSV import template columns. */
export const CSV_COLUMNS = [
  "product_name",
  "category",
  "slug",
  "description",
  "ingredients",
  "allergens",
  "storage",
  "dietary_mark",
  "gst_rate_percent",
  "variant_name",
  "sku",
  "weight_grams",
  "flavour",
  "price_inr",
  "stock",
  "image_urls",
] as const;

export function csvTemplate(): string {
  return (
    CSV_COLUMNS.join(",") +
    "\n" +
    "70% Dark Origin Bar,Dark Chocolate,70-percent-dark-origin-bar,A rich dark chocolate bar,Cocoa mass; cocoa butter; sugar,Contains milk,Store in a cool dry place,VEG,0,80 g bar,DRK-70-080,80,,250.00,40,https://example.com/image1.jpg\n"
  );
}

interface CsvRow {
  product_name: string;
  category: string;
  slug?: string;
  description?: string;
  ingredients?: string;
  allergens?: string;
  storage?: string;
  dietary_mark?: string;
  gst_rate_percent?: string;
  variant_name: string;
  sku: string;
  weight_grams?: string;
  flavour?: string;
  price_inr: string;
  stock?: string;
  image_urls?: string;
}

export interface RowResult {
  row: number;
  sku: string;
  action: "create_product" | "update_product" | "create_variant" | "update_variant";
  errors: string[];
}

function slugify(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function validateRow(row: CsvRow, index: number): string[] {
  const errors: string[] = [];
  if (!row.product_name?.trim()) errors.push("product_name is required");
  if (!row.category?.trim()) errors.push("category is required");
  if (!row.variant_name?.trim()) errors.push("variant_name is required");
  if (!row.sku?.trim()) errors.push("sku is required");
  if (!row.price_inr || Number.isNaN(Number(row.price_inr)))
    errors.push("price_inr must be a number");
  if (row.dietary_mark && !["VEG", "NON_VEG"].includes(row.dietary_mark.toUpperCase())) {
    errors.push("dietary_mark must be VEG or NON_VEG");
  }
  void index;
  return errors;
}

export async function parseAndValidateCsv(content: string): Promise<RowResult[]> {
  const rows: CsvRow[] = parse(content, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
  });
  const results: RowResult[] = [];

  const existingCategories = await db.category.findMany();
  const categoryByName = new Map(
    existingCategories.map((c) => [c.name.toLowerCase(), c]),
  );
  const existingVariants = await db.productVariant.findMany({ select: { sku: true } });
  const existingSkus = new Set(existingVariants.map((v) => v.sku));

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const errors = validateRow(row, i);
    if (!categoryByName.has(row.category?.trim().toLowerCase())) {
      errors.push(
        `category "${row.category}" does not exist — create it first in Categories`,
      );
    }

    results.push({
      row: i + 2, // +1 for header, +1 for 1-indexing
      sku: row.sku,
      action: existingSkus.has(row.sku) ? "update_variant" : "create_variant",
      errors,
    });
  }

  return results;
}

export interface CommitSummary {
  productsCreated: number;
  productsUpdated: number;
  variantsCreated: number;
  variantsUpdated: number;
}

export async function commitCsvImport(content: string): Promise<CommitSummary> {
  const rows: CsvRow[] = parse(content, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
  });
  const summary: CommitSummary = {
    productsCreated: 0,
    productsUpdated: 0,
    variantsCreated: 0,
    variantsUpdated: 0,
  };

  const categories = await db.category.findMany();
  const categoryByName = new Map(categories.map((c) => [c.name.toLowerCase(), c]));

  // Group rows by product (slug if given, else slugified product_name).
  const productGroups = new Map<string, CsvRow[]>();
  for (const row of rows) {
    const key = (row.slug?.trim() || slugify(row.product_name)).toLowerCase();
    if (!productGroups.has(key)) productGroups.set(key, []);
    productGroups.get(key)!.push(row);
  }

  for (const [slug, groupRows] of productGroups) {
    const first = groupRows[0];
    const category = categoryByName.get(first.category.trim().toLowerCase());
    if (!category) continue; // already flagged in dry run; skip rather than fail the whole import

    let product = await db.product.findUnique({ where: { slug } });
    const productData = {
      categoryId: category.id,
      name: first.product_name,
      slug,
      description: first.description || undefined,
      ingredients: first.ingredients || undefined,
      allergens: first.allergens || undefined,
      storageInstructions: first.storage || undefined,
      dietaryMark: (first.dietary_mark?.toUpperCase() as "VEG" | "NON_VEG") || "VEG",
      gstRateBps: first.gst_rate_percent
        ? Math.round(Number(first.gst_rate_percent) * 100)
        : 0,
    };

    if (product) {
      product = await db.product.update({ where: { id: product.id }, data: productData });
      summary.productsUpdated++;
    } else {
      product = await db.product.create({ data: { ...productData, isActive: true } });
      summary.productsCreated++;
    }

    for (const [variantIndex, row] of groupRows.entries()) {
      const existingVariant = await db.productVariant.findUnique({
        where: { sku: row.sku },
      });
      const variantData = {
        productId: product.id,
        name: row.variant_name,
        weightGrams: row.weight_grams ? Number(row.weight_grams) : undefined,
        flavour: row.flavour || undefined,
        pricePaise: rupeesToPaise(Number(row.price_inr)),
        stockQuantity: row.stock ? Number(row.stock) : 0,
        sortOrder: variantIndex,
      };

      if (existingVariant) {
        await db.productVariant.update({
          where: { id: existingVariant.id },
          data: {
            name: variantData.name,
            weightGrams: variantData.weightGrams,
            flavour: variantData.flavour,
            pricePaise: variantData.pricePaise,
            sortOrder: variantData.sortOrder,
          },
        });
        summary.variantsUpdated++;
      } else {
        await db.productVariant.create({
          data: {
            ...variantData,
            sku: row.sku,
            trackInventory: true,
            lowStockThreshold: 5,
            isActive: true,
          },
        });
        summary.variantsCreated++;
      }
    }

    if (first.image_urls) {
      const urls = first.image_urls
        .split(/[|,]/)
        .map((u) => u.trim())
        .filter(Boolean);
      const existingImages = await db.productImage.count({
        where: { productId: product.id },
      });
      if (existingImages === 0 && urls.length > 0) {
        for (const [i, url] of urls.entries()) {
          await db.productImage.create({
            data: {
              productId: product.id,
              url,
              publicId: `csv-import/${slug}-${i}`,
              altText: product.name,
              sortOrder: i,
            },
          });
        }
      }
    }
  }

  return summary;
}

export function toCsvExport(
  products: Array<{
    name: string;
    slug: string;
    description: string | null;
    ingredients: string | null;
    allergens: string | null;
    storageInstructions: string | null;
    dietaryMark: string;
    gstRateBps: number;
    category: { name: string };
    variants: Array<{
      name: string;
      sku: string;
      weightGrams: number | null;
      flavour: string | null;
      pricePaise: number;
      stockQuantity: number;
    }>;
    images: Array<{ url: string }>;
  }>,
): string {
  const lines: string[] = [CSV_COLUMNS.join(",")];
  for (const product of products) {
    const imageUrls = product.images.map((i) => i.url).join("|");
    for (const variant of product.variants) {
      const row = [
        product.name,
        product.category.name,
        product.slug,
        product.description ?? "",
        product.ingredients ?? "",
        product.allergens ?? "",
        product.storageInstructions ?? "",
        product.dietaryMark,
        (product.gstRateBps / 100).toString(),
        variant.name,
        variant.sku,
        variant.weightGrams?.toString() ?? "",
        variant.flavour ?? "",
        (variant.pricePaise / 100).toFixed(2),
        variant.stockQuantity.toString(),
        imageUrls,
      ].map((value) => `"${String(value).replace(/"/g, '""')}"`);
      lines.push(row.join(","));
    }
  }
  return "\uFEFF" + lines.join("\n"); // UTF-8 BOM so it opens correctly in Excel (Section 13.9)
}
