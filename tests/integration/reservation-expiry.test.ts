import { randomUUID } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { releaseExpiredReservations } from "@/services/reservation.service";
import {
  cleanupFixture,
  createCheckoutFixture,
  createOrderWithPayment,
  type TestFixture,
} from "./helpers";

/**
 * Build Spec Section 8.4: an order left PENDING_PAYMENT past its
 * reservationExpiresAt must have its stock and pickup-slot booking
 * released, and move to EXPIRED — but a still-live reservation, or one
 * already past PENDING_PAYMENT, must be left untouched.
 */
describe("Reservation expiry release", () => {
  let fixture: TestFixture | undefined;
  let orderIds: string[] = [];

  afterEach(async () => {
    if (fixture) {
      await cleanupFixture(fixture, orderIds);
      fixture = undefined;
      orderIds = [];
    }
  });

  it("releases stock and the pickup slot for an expired reservation, and marks it EXPIRED", async () => {
    fixture = await createCheckoutFixture({
      stockQuantity: 5,
      slotCapacity: 5,
      tag: "expiry-release",
    });
    // Reserve one unit of stock and one slot seat, as createOrder would.
    await db.productVariant.update({
      where: { id: fixture.variantId },
      data: { stockQuantity: { decrement: 1 } },
    });
    await db.pickupSlot.update({
      where: { id: fixture.slotId },
      data: { bookedCount: 1 },
    });

    const orderId = randomUUID();
    orderIds.push(orderId);
    await createOrderWithPayment({
      fixture,
      orderId,
      providerOrderId: `order_test_${randomUUID()}`,
      amountPaise: 10000,
      reservationExpiresAt: new Date(Date.now() - 60_000), // 1 minute ago
    });

    const releasedCount = await releaseExpiredReservations();
    expect(releasedCount).toBeGreaterThanOrEqual(1);

    const order = await db.order.findUniqueOrThrow({ where: { id: orderId } });
    expect(order.orderStatus).toBe("EXPIRED");
    expect(order.paymentStatus).toBe("EXPIRED");

    const variant = await db.productVariant.findUniqueOrThrow({
      where: { id: fixture.variantId },
    });
    expect(variant.stockQuantity).toBe(5); // back to the original count

    const slot = await db.pickupSlot.findUniqueOrThrow({ where: { id: fixture.slotId } });
    expect(slot.bookedCount).toBe(0);

    const history = await db.orderStatusHistory.findFirst({
      where: { orderId, toStatus: "EXPIRED" },
    });
    expect(history).not.toBeNull();
  });

  it("does not touch a reservation that has not expired yet", async () => {
    fixture = await createCheckoutFixture({
      stockQuantity: 5,
      slotCapacity: 5,
      tag: "expiry-live",
    });
    await db.productVariant.update({
      where: { id: fixture.variantId },
      data: { stockQuantity: { decrement: 1 } },
    });
    await db.pickupSlot.update({
      where: { id: fixture.slotId },
      data: { bookedCount: 1 },
    });

    const orderId = randomUUID();
    orderIds.push(orderId);
    await createOrderWithPayment({
      fixture,
      orderId,
      providerOrderId: `order_test_${randomUUID()}`,
      amountPaise: 10000,
      reservationExpiresAt: new Date(Date.now() + 15 * 60_000), // 15 minutes from now
    });

    await releaseExpiredReservations();

    const order = await db.order.findUniqueOrThrow({ where: { id: orderId } });
    expect(order.orderStatus).toBe("PENDING_PAYMENT");

    const variant = await db.productVariant.findUniqueOrThrow({
      where: { id: fixture.variantId },
    });
    expect(variant.stockQuantity).toBe(4); // still reserved
  });

  it("is idempotent: running it twice never double-releases the same order", async () => {
    fixture = await createCheckoutFixture({
      stockQuantity: 5,
      slotCapacity: 5,
      tag: "expiry-idempotent",
    });
    await db.productVariant.update({
      where: { id: fixture.variantId },
      data: { stockQuantity: { decrement: 1 } },
    });
    await db.pickupSlot.update({
      where: { id: fixture.slotId },
      data: { bookedCount: 1 },
    });

    const orderId = randomUUID();
    orderIds.push(orderId);
    await createOrderWithPayment({
      fixture,
      orderId,
      providerOrderId: `order_test_${randomUUID()}`,
      amountPaise: 10000,
      reservationExpiresAt: new Date(Date.now() - 60_000),
    });

    await releaseExpiredReservations();
    const secondRunReleased = await releaseExpiredReservations();
    expect(secondRunReleased).toBe(0); // already EXPIRED, not PENDING_PAYMENT anymore

    const variant = await db.productVariant.findUniqueOrThrow({
      where: { id: fixture.variantId },
    });
    expect(variant.stockQuantity).toBe(5); // released exactly once, not twice
  });
});
