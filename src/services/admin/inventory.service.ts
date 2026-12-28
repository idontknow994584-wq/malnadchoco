import { db } from "@/lib/db";
import { notifyLowStock } from "@/services/notification.service";

export async function listInventory(filters: { lowStockOnly?: boolean }) {
  const variants = await db.productVariant.findMany({
    where: { deletedAt: null, trackInventory: true },
    include: { product: true },
    orderBy: { product: { name: "asc" } },
  });
  return filters.lowStockOnly
    ? variants.filter((v) => v.stockQuantity <= v.lowStockThreshold)
    : variants;
}

export async function getInventoryHistory(variantId: string) {
  return db.inventoryMovement.findMany({
    where: { variantId },
    // Select only safe admin fields — never passwordHash/totpSecretEnc.
    include: { admin: { select: { id: true, name: true, email: true } } },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
}

export class InventoryError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

/**
 * Manual stock adjustment (Build Spec Section 13.4): a required reason,
 * applied with an atomic conditional update so it can never push stock
 * negative, and always leaves an InventoryMovement row.
 */
export async function adjustStock(
  variantId: string,
  delta: number,
  note: string,
  adminId: string,
): Promise<void> {
  if (delta === 0) {
    throw new InventoryError("INVALID_DELTA", "Adjustment can't be zero.");
  }

  await db.$transaction(async (tx) => {
    const affected =
      delta > 0
        ? await tx.$executeRaw`
            UPDATE "ProductVariant" SET "stockQuantity" = "stockQuantity" + ${delta} WHERE "id" = ${variantId}
          `
        : await tx.$executeRaw`
            UPDATE "ProductVariant"
            SET "stockQuantity" = "stockQuantity" + ${delta}
            WHERE "id" = ${variantId} AND "stockQuantity" + ${delta} >= 0
          `;
    if (affected === 0) {
      throw new InventoryError("INSUFFICIENT_STOCK", "That would take stock below zero.");
    }

    await tx.inventoryMovement.create({
      data: {
        variantId,
        delta,
        reason: delta > 0 ? "MANUAL_ADD" : "MANUAL_REMOVE",
        adminId,
        note,
      },
    });
  });

  if (delta < 0) {
    const current = await db.productVariant.findUnique({ where: { id: variantId } });
    if (current && current.stockQuantity <= current.lowStockThreshold) {
      await notifyLowStock(variantId).catch((error: unknown) => {
        console.error("notifyLowStock failed", error);
      });
    }
  }
}
