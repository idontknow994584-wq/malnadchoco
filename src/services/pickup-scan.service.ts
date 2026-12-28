import { createHash } from "node:crypto";
import { db } from "@/lib/db";
import { computePickupToken } from "@/services/payment.service";

export class PickupScanError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

function hashPickupToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/**
 * Build Spec Section 15.3: scanning looks the order up by the QR token's
 * hash. Returns a summary for staff to visually confirm before redeeming
 * — never auto-redeems on scan alone.
 */
export async function lookupOrderByPickupToken(token: string) {
  const pickupTokenHash = hashPickupToken(token);
  const order = await db.order.findUnique({
    where: { pickupTokenHash },
    include: { items: true, pickupLocation: true },
  });
  if (!order) {
    throw new PickupScanError("NOT_FOUND", "This QR code doesn't match any order.");
  }
  return order;
}

/** Fallback for staff who don't have a scannable QR handy — looks the order up by its printed order number. */
export async function lookupOrderByOrderNumber(orderNumber: string) {
  const order = await db.order.findUnique({
    where: { orderNumber },
    include: { items: true, pickupLocation: true },
  });
  if (!order) {
    throw new PickupScanError("NOT_FOUND", "No order with that number.");
  }
  return order;
}

/**
 * Marks an order COLLECTED. Idempotent-safe against double scans: refuses
 * only if the order isn't in a collectable state, not if it's already
 * collected (reported distinctly so the UI can show "already collected").
 */
export async function redeemPickup(orderId: string, adminId: string, note?: string) {
  return db.$transaction(async (tx) => {
    const order = await tx.order.findUniqueOrThrow({ where: { id: orderId } });

    if (order.orderStatus === "COLLECTED") {
      throw new PickupScanError(
        "ALREADY_COLLECTED",
        "This order was already marked collected.",
      );
    }
    if (order.orderStatus !== "READY_FOR_PICKUP") {
      throw new PickupScanError(
        "NOT_READY",
        `This order is "${order.orderStatus}", not ready for pickup yet.`,
      );
    }

    const updated = await tx.order.update({
      where: { id: orderId },
      data: { orderStatus: "COLLECTED", collectedAt: new Date() },
    });
    await tx.orderStatusHistory.create({
      data: {
        orderId,
        fromStatus: order.orderStatus,
        toStatus: "COLLECTED",
        changedByAdminId: adminId,
        note: note ?? "Collected at pickup counter",
      },
    });
    return updated;
  });
}

/** Staff-correctable reversal of an accidental scan (Section 15.3). */
export async function reverseCollection(
  orderId: string,
  adminId: string,
  reason: string,
) {
  return db.$transaction(async (tx) => {
    const order = await tx.order.findUniqueOrThrow({ where: { id: orderId } });
    if (order.orderStatus !== "COLLECTED") {
      throw new PickupScanError("NOT_COLLECTED", "This order isn't marked as collected.");
    }
    const updated = await tx.order.update({
      where: { id: orderId },
      data: { orderStatus: "READY_FOR_PICKUP", collectedAt: null },
    });
    await tx.orderStatusHistory.create({
      data: {
        orderId,
        fromStatus: "COLLECTED",
        toStatus: "READY_FOR_PICKUP",
        changedByAdminId: adminId,
        note: `Reversed: ${reason}`,
      },
    });
    return updated;
  });
}

/** Recomputes a QR-renderable pickup token from its stored nonce, never persisted in plaintext. */
export async function getPickupTokenForOrder(orderId: string): Promise<string | null> {
  const order = await db.order.findUniqueOrThrow({
    where: { id: orderId },
    select: { pickupNonce: true },
  });
  if (!order.pickupNonce) return null;
  return computePickupToken(orderId, order.pickupNonce);
}
