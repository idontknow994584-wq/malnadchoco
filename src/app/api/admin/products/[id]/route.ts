import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/api-error";
import { isTrustedOrigin } from "@/lib/csrf";
import { AuthError, requireCapability } from "@/lib/auth/require-role";
import { writeAuditLog } from "@/lib/auth/audit";
import {
  archiveProduct,
  diffPriceChanges,
  getProductAdmin,
  updateProduct,
} from "@/services/admin/product.service";

const variantSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(1),
  sku: z.string().min(1),
  weightGrams: z.number().int().positive().optional(),
  flavour: z.string().optional(),
  pricePaise: z.number().int().min(0),
  mrpPaise: z.number().int().min(0).optional(),
  stockQuantity: z.number().int().min(0),
  trackInventory: z.boolean(),
  lowStockThreshold: z.number().int().min(0),
  isActive: z.boolean(),
  sortOrder: z.number().int(),
});

const productSchema = z.object({
  categoryId: z.string().uuid(),
  name: z.string().min(1).max(200),
  slug: z.string().optional(),
  shortDescription: z.string().optional(),
  description: z.string().optional(),
  ingredients: z.string().optional(),
  allergens: z.string().optional(),
  storageInstructions: z.string().optional(),
  shelfLifeDays: z.number().int().positive().optional(),
  nutritionInfo: z.string().optional(),
  dietaryMark: z.enum(["VEG", "NON_VEG"]),
  gstRateBps: z.number().int().min(0).max(10000),
  hsnCode: z.string().optional(),
  isFeatured: z.boolean(),
  isBestSeller: z.boolean(),
  isActive: z.boolean(),
  seoTitle: z.string().optional(),
  seoDescription: z.string().optional(),
  variants: z.array(variantSchema).min(1),
});

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await requireCapability("products.manage");
  } catch (error) {
    if (error instanceof AuthError)
      return apiError(error.status, "UNAUTHORIZED", error.message);
    throw error;
  }
  const { id } = await params;
  const product = await getProductAdmin(id);
  if (!product) return apiError(404, "NOT_FOUND", "Product not found.");
  return NextResponse.json({ product });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!isTrustedOrigin(request)) {
    return apiError(403, "FORBIDDEN_ORIGIN", "Request origin not allowed.");
  }
  let session;
  try {
    session = await requireCapability("products.manage");
  } catch (error) {
    if (error instanceof AuthError)
      return apiError(error.status, "UNAUTHORIZED", error.message);
    throw error;
  }

  const { id } = await params;
  const parsed = productSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Invalid product.", {
      body: parsed.error.message,
    });
  }

  const existing = await getProductAdmin(id);
  if (!existing) return apiError(404, "NOT_FOUND", "Product not found.");

  const priceChanges = diffPriceChanges(existing.variants, parsed.data.variants);

  const product = await updateProduct(id, parsed.data);

  await writeAuditLog({
    adminId: session.adminId,
    action: "product.update",
    entityType: "Product",
    entityId: id,
    metadata: { name: product.name },
  });
  for (const change of priceChanges) {
    await writeAuditLog({
      adminId: session.adminId,
      action: "product.price_change",
      entityType: "ProductVariant",
      entityId: change.variantId,
      metadata: { fromPaise: change.from, toPaise: change.to },
    });
  }

  return NextResponse.json({ product });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let session;
  try {
    session = await requireCapability("products.manage");
  } catch (error) {
    if (error instanceof AuthError)
      return apiError(error.status, "UNAUTHORIZED", error.message);
    throw error;
  }
  const { id } = await params;
  await archiveProduct(id);
  await writeAuditLog({
    adminId: session.adminId,
    action: "product.archive",
    entityType: "Product",
    entityId: id,
  });
  return NextResponse.json({ ok: true });
}
