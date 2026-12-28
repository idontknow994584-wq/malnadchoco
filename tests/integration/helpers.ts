import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { computeAccessToken, hashAccessToken } from "@/lib/auth/access-token";
import type { CheckoutSettings } from "@/services/order.service";

/** Generous defaults so lead-time/window/min-order checks never block a test. */
export const TEST_SETTINGS: CheckoutSettings = {
  minimumOrderPaise: 0,
  maxQuantityPerLine: 100,
  leadTimeHours: 0,
  bookingWindowDays: 60,
  reservationMinutes: 15,
};

export function futurePickupDate(daysAhead = 7): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + daysAhead);
  return d.toISOString().slice(0, 10);
}

export interface TestFixture {
  categoryId: string;
  productId: string;
  variantId: string;
  locationId: string;
  slotId: string;
  slotDate: string;
  slotStartTime: string;
}

/** Creates one product/variant + one pickup location/slot for a test, tagged for easy cleanup. */
export async function createCheckoutFixture(opts: {
  stockQuantity: number;
  slotCapacity: number;
  tag: string;
}): Promise<TestFixture> {
  const category = await db.category.create({
    data: { name: `Test ${opts.tag}`, slug: `test-${opts.tag}-${randomUUID()}` },
  });
  const product = await db.product.create({
    data: {
      categoryId: category.id,
      name: `Test Product ${opts.tag}`,
      slug: `test-product-${opts.tag}-${randomUUID()}`,
      isActive: true,
    },
  });
  const variant = await db.productVariant.create({
    data: {
      productId: product.id,
      name: "Default",
      sku: `TEST-${opts.tag}-${randomUUID()}`,
      pricePaise: 10000,
      stockQuantity: opts.stockQuantity,
      trackInventory: true,
      isActive: true,
    },
  });
  const location = await db.pickupLocation.create({
    data: { name: `Test Location ${opts.tag}`, address: "Test address", isActive: true },
  });
  const slotDate = futurePickupDate();
  const slotStartTime = "10:00";
  const slot = await db.pickupSlot.create({
    data: {
      locationId: location.id,
      date: new Date(`${slotDate}T00:00:00`),
      startTime: slotStartTime,
      endTime: "11:00",
      capacity: opts.slotCapacity,
      bookedCount: 0,
    },
  });

  return {
    categoryId: category.id,
    productId: product.id,
    variantId: variant.id,
    locationId: location.id,
    slotId: slot.id,
    slotDate,
    slotStartTime,
  };
}

export async function createTestCart(
  variantId: string,
  quantity: number,
): Promise<string> {
  const cart = await db.cart.create({
    data: {
      sessionToken: randomUUID(),
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      items: { create: [{ variantId, quantity }] },
    },
  });
  return cart.id;
}

/** Minimal Order + Payment pair, reused by the expiry/refund/webhook tests. */
export async function createOrderWithPayment(opts: {
  fixture: TestFixture;
  orderId: string;
  providerOrderId: string;
  amountPaise: number;
  orderStatus?: "PENDING_PAYMENT" | "CONFIRMED";
  paymentStatus?: "CREATED" | "SUCCESS";
  reservationExpiresAt?: Date;
}): Promise<void> {
  const accessNonce = randomUUID();
  await db.order.create({
    data: {
      id: opts.orderId,
      orderNumber: `TEST-${randomUUID()}`,
      accessNonce,
      accessTokenHash: hashAccessToken(computeAccessToken(opts.orderId, accessNonce)),
      customerName: "Test Customer",
      customerEmail: "test-customer@example.com",
      customerPhone: "9876543210",
      subtotalPaise: opts.amountPaise,
      totalPaise: opts.amountPaise,
      orderStatus: opts.orderStatus ?? "PENDING_PAYMENT",
      paymentStatus: opts.paymentStatus ?? "CREATED",
      pickupLocationId: opts.fixture.locationId,
      pickupSlotId: opts.fixture.slotId,
      pickupDateSnapshot: new Date(`${futurePickupDate()}T00:00:00`),
      pickupStartSnapshot: opts.fixture.slotStartTime,
      pickupEndSnapshot: "11:00",
      reservationExpiresAt: opts.reservationExpiresAt,
      items: {
        create: [
          {
            productId: opts.fixture.productId,
            variantId: opts.fixture.variantId,
            nameSnapshot: "Test Product",
            variantSnapshot: "Default",
            skuSnapshot: "TEST-SKU",
            unitPricePaise: opts.amountPaise,
            gstRateBpsSnapshot: 0,
            quantity: 1,
            lineTotalPaise: opts.amountPaise,
          },
        ],
      },
    },
  });
  await db.payment.create({
    data: {
      orderId: opts.orderId,
      provider: "RAZORPAY",
      providerOrderId: opts.providerOrderId,
      amountPaise: opts.amountPaise,
      currency: "INR",
      status: opts.paymentStatus === "SUCCESS" ? "SUCCESS" : "CREATED",
    },
  });
}

export async function cleanupFixture(fixture: TestFixture, orderIds: string[] = []) {
  if (orderIds.length > 0) {
    await db.refund.deleteMany({ where: { orderId: { in: orderIds } } });
    await db.orderStatusHistory.deleteMany({ where: { orderId: { in: orderIds } } });
    await db.orderItem.deleteMany({ where: { orderId: { in: orderIds } } });
    await db.payment.deleteMany({ where: { orderId: { in: orderIds } } });
    await db.order.deleteMany({ where: { id: { in: orderIds } } });
  }
  const relatedCartItems = await db.cartItem.findMany({
    where: { variantId: fixture.variantId },
    select: { cartId: true },
  });
  const cartIds = [...new Set(relatedCartItems.map((c) => c.cartId))];
  await db.cartItem.deleteMany({ where: { variantId: fixture.variantId } });
  await db.cart.deleteMany({ where: { id: { in: cartIds } } });
  await db.pickupSlot.delete({ where: { id: fixture.slotId } }).catch(() => {});
  await db.pickupLocation.delete({ where: { id: fixture.locationId } }).catch(() => {});
  await db.productVariant.delete({ where: { id: fixture.variantId } }).catch(() => {});
  await db.product.delete({ where: { id: fixture.productId } }).catch(() => {});
  await db.category.delete({ where: { id: fixture.categoryId } }).catch(() => {});
}
