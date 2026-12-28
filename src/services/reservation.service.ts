import { db } from "@/lib/db";

/**
 * Reservation expiry (Build Spec Section 8.4). "Expired" means
 * orderStatus = PENDING_PAYMENT and reservationExpiresAt < now. Released
 * lazily at the start of checkout/slot-availability/stock queries, and by
 * the cron safety net (/api/cron/release-expired) — this function is the
 * single implementation both call.
 */
export async function releaseExpiredReservations(): Promise<number> {
  const expired = await db.order.findMany({
    where: {
      orderStatus: "PENDING_PAYMENT",
      reservationExpiresAt: { lt: new Date() },
    },
    include: { items: true },
  });

  let releasedCount = 0;

  for (const order of expired) {
    await db.$transaction(async (tx) => {
      // Re-check inside the transaction: another process may have already
      // released (or confirmed) this order between the findMany above and
      // now. The unique (orderId, variantId, reason) constraint on
      // InventoryMovement also stops a double release at the DB level.
      const fresh = await tx.order.findUnique({ where: { id: order.id } });
      if (!fresh || fresh.orderStatus !== "PENDING_PAYMENT") return;
      if (!fresh.reservationExpiresAt || fresh.reservationExpiresAt >= new Date()) return;

      for (const item of order.items) {
        await tx.productVariant.update({
          where: { id: item.variantId },
          data: { stockQuantity: { increment: item.quantity } },
        });
        await tx.inventoryMovement.upsert({
          where: {
            orderId_variantId_reason: {
              orderId: order.id,
              variantId: item.variantId,
              reason: "ORDER_RELEASED",
            },
          },
          update: {},
          create: {
            variantId: item.variantId,
            delta: item.quantity,
            reason: "ORDER_RELEASED",
            orderId: order.id,
            note: "Reservation expired",
          },
        });
      }

      await tx.pickupSlot.update({
        where: { id: order.pickupSlotId },
        data: { bookedCount: { decrement: 1 } },
      });

      await tx.order.update({
        where: { id: order.id },
        data: { orderStatus: "EXPIRED", paymentStatus: "EXPIRED" },
      });

      await tx.orderStatusHistory.create({
        data: {
          orderId: order.id,
          fromStatus: "PENDING_PAYMENT",
          toStatus: "EXPIRED",
          note: "Reservation window elapsed",
        },
      });

      releasedCount += 1;
    });
  }

  return releasedCount;
}

/**
 * Immediate release for a single order (Section 8.3: "If gateway creation
 * fails, release the reservation immediately" — not waiting for the
 * 15-minute window). Safe to call even if the order was already released
 * or confirmed: it's a no-op in that case.
 */
export async function releaseOrderImmediately(
  orderId: string,
  note: string,
): Promise<void> {
  await db.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: { items: true },
    });
    if (!order || order.orderStatus !== "PENDING_PAYMENT") return;

    for (const item of order.items) {
      await tx.productVariant.update({
        where: { id: item.variantId },
        data: { stockQuantity: { increment: item.quantity } },
      });
      await tx.inventoryMovement.upsert({
        where: {
          orderId_variantId_reason: {
            orderId,
            variantId: item.variantId,
            reason: "ORDER_RELEASED",
          },
        },
        update: {},
        create: {
          variantId: item.variantId,
          delta: item.quantity,
          reason: "ORDER_RELEASED",
          orderId,
          note,
        },
      });
    }

    await tx.pickupSlot.update({
      where: { id: order.pickupSlotId },
      data: { bookedCount: { decrement: 1 } },
    });

    await tx.order.update({
      where: { id: orderId },
      data: { orderStatus: "EXPIRED", paymentStatus: "EXPIRED" },
    });

    await tx.orderStatusHistory.create({
      data: { orderId, fromStatus: "PENDING_PAYMENT", toStatus: "EXPIRED", note },
    });
  });
}
