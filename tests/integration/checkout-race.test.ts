import { afterEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { createOrder, CheckoutError } from "@/services/order.service";
import {
  cleanupFixture,
  createCheckoutFixture,
  createTestCart,
  TEST_SETTINGS,
  type TestFixture,
} from "./helpers";

/**
 * Build Spec Section 19.1: parallel checkout must never oversell stock or
 * double-book a pickup slot. createOrder() enforces this with atomic
 * conditional UPDATEs (Section 8.3) — this proves it under real
 * concurrency, not just by reading the SQL.
 */
describe("checkout concurrency", () => {
  let fixture: TestFixture | undefined;
  let orderIds: string[] = [];

  afterEach(async () => {
    if (fixture) {
      await cleanupFixture(fixture, orderIds);
      fixture = undefined;
      orderIds = [];
    }
  });

  it("never oversells the last unit of stock when two checkouts race", async () => {
    fixture = await createCheckoutFixture({
      stockQuantity: 1,
      slotCapacity: 5,
      tag: "stock-race",
    });
    const cartIds = await Promise.all([
      createTestCart(fixture.variantId, 1),
      createTestCart(fixture.variantId, 1),
      createTestCart(fixture.variantId, 1),
      createTestCart(fixture.variantId, 1),
      createTestCart(fixture.variantId, 1),
    ]);

    const pickup = {
      locationId: fixture.locationId,
      date: fixture.slotDate,
      startTime: fixture.slotStartTime,
    };
    const customer = {
      name: "Race Tester",
      email: "race@example.com",
      phone: "9876543210",
    };

    const results = await Promise.allSettled(
      cartIds.map((cartId) => createOrder(cartId, customer, pickup, TEST_SETTINGS)),
    );

    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");
    expect(fulfilled.length).toBe(1);
    expect(rejected.length).toBe(4);
    for (const r of rejected) {
      if (r.status === "rejected") {
        expect(r.reason).toBeInstanceOf(CheckoutError);
        expect((r.reason as CheckoutError).code).toBe("OUT_OF_STOCK");
      }
    }

    orderIds = fulfilled.map(
      (r) => (r as PromiseFulfilledResult<{ orderId: string }>).value.orderId,
    );

    const variant = await db.productVariant.findUniqueOrThrow({
      where: { id: fixture.variantId },
    });
    expect(variant.stockQuantity).toBe(0); // never negative, never still 1 with two orders
  });

  it("never double-books a pickup slot at capacity 1 when two checkouts race", async () => {
    fixture = await createCheckoutFixture({
      stockQuantity: 100,
      slotCapacity: 1,
      tag: "slot-race",
    });
    const cartIds = await Promise.all([
      createTestCart(fixture.variantId, 1),
      createTestCart(fixture.variantId, 1),
      createTestCart(fixture.variantId, 1),
      createTestCart(fixture.variantId, 1),
      createTestCart(fixture.variantId, 1),
    ]);

    const pickup = {
      locationId: fixture.locationId,
      date: fixture.slotDate,
      startTime: fixture.slotStartTime,
    };
    const customer = {
      name: "Race Tester",
      email: "race@example.com",
      phone: "9876543210",
    };

    const results = await Promise.allSettled(
      cartIds.map((cartId) => createOrder(cartId, customer, pickup, TEST_SETTINGS)),
    );

    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");
    expect(fulfilled.length).toBe(1);
    expect(rejected.length).toBe(4);
    for (const r of rejected) {
      if (r.status === "rejected") {
        expect(r.reason).toBeInstanceOf(CheckoutError);
        expect((r.reason as CheckoutError).code).toBe("PICKUP_SLOT_FULL");
      }
    }

    orderIds = fulfilled.map(
      (r) => (r as PromiseFulfilledResult<{ orderId: string }>).value.orderId,
    );

    const slot = await db.pickupSlot.findUniqueOrThrow({ where: { id: fixture.slotId } });
    expect(slot.bookedCount).toBe(1); // never over capacity
  });
});
