import { randomBytes, randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { addPaise, multiplyPaise } from "@/lib/money";
import { calculateOrderTax } from "@/lib/tax";
import { checkLeadTimeAndWindow, isBlackoutDate } from "@/lib/slots";
import { formatOrderNumber } from "@/lib/order-number";
import { computeAccessToken, hashAccessToken } from "@/lib/auth/access-token";
import { releaseExpiredReservations } from "@/services/reservation.service";

const ORDER_PREFIX = "ORD";

export class CheckoutError extends Error {
  constructor(
    public code: string,
    message: string,
    public fields?: Record<string, string>,
  ) {
    super(message);
  }
}

export interface CheckoutCustomer {
  name: string;
  email: string;
  phone: string;
  notes?: string;
}

export interface CheckoutPickup {
  locationId: string;
  date: string; // "YYYY-MM-DD"
  startTime: string; // "HH:MM"
}

export interface CheckoutSettings {
  minimumOrderPaise: number;
  maxQuantityPerLine: number;
  leadTimeHours: number;
  bookingWindowDays: number;
  reservationMinutes: number;
}

export interface CheckoutResult {
  orderId: string;
  orderNumber: string;
  accessToken: string;
  totalPaise: number;
  reservationExpiresAt: Date;
  lowStockVariantIds: string[];
}

/**
 * Build Spec Section 8.3: one database transaction does everything below,
 * or none of it. Stock and slot capacity are enforced with atomic
 * conditional UPDATEs (raw SQL, per Section 9.4's note that this is the
 * one place raw SQL is used) so two simultaneous checkouts for the last
 * unit/slot can never both succeed.
 */
export async function createOrder(
  cartId: string,
  customer: CheckoutCustomer,
  pickup: CheckoutPickup,
  settings: CheckoutSettings,
): Promise<CheckoutResult> {
  // Lazy release (Section 8.4) before touching stock/slots, so an order
  // that's already past its reservation window doesn't hold capacity
  // hostage against this new checkout.
  await releaseExpiredReservations();

  const cart = await db.cart.findUnique({
    where: { id: cartId },
    include: {
      items: { include: { variant: { include: { product: true } } } },
    },
  });

  if (!cart || cart.items.length === 0) {
    throw new CheckoutError("EMPTY_CART", "Your cart is empty.");
  }

  // Step 1-2: load + validate cart lines.
  for (const item of cart.items) {
    const variant = item.variant;
    if (
      variant.deletedAt ||
      !variant.isActive ||
      variant.product.deletedAt ||
      !variant.product.isActive
    ) {
      throw new CheckoutError(
        "ITEM_UNAVAILABLE",
        `${variant.product.name} (${variant.name}) is no longer available. Please remove it from your cart.`,
      );
    }
    if (item.quantity > settings.maxQuantityPerLine) {
      throw new CheckoutError(
        "MAX_QUANTITY_EXCEEDED",
        `Maximum ${settings.maxQuantityPerLine} per item.`,
      );
    }
  }

  const lineTotals = cart.items.map((item) => ({
    item,
    lineTotalPaise: multiplyPaise(item.variant.pricePaise, item.quantity),
  }));
  const subtotalPaise = addPaise(...lineTotals.map((l) => l.lineTotalPaise));
  if (subtotalPaise < settings.minimumOrderPaise) {
    throw new CheckoutError(
      "BELOW_MINIMUM_ORDER",
      `Minimum order amount not met. Add more items to continue.`,
    );
  }
  const taxPaise = calculateOrderTax(
    lineTotals.map((l) => ({
      lineTotalPaise: l.lineTotalPaise,
      gstRateBps: l.item.variant.product.gstRateBps,
    })),
  );

  // Step 4 (validated before the transaction; re-validated for freshness
  // of the slot/location rows the transaction actually locks):
  const location = await db.pickupLocation.findUnique({
    where: { id: pickup.locationId },
  });
  if (!location || !location.isActive) {
    throw new CheckoutError(
      "PICKUP_LOCATION_INVALID",
      "This pickup location is not available.",
    );
  }
  const blackouts = await db.pickupBlackout.findMany({
    where: { locationId: pickup.locationId },
  });
  if (
    isBlackoutDate(
      pickup.date,
      blackouts.map((b) => b.date.toISOString().slice(0, 10)),
    )
  ) {
    throw new CheckoutError(
      "PICKUP_DATE_UNAVAILABLE",
      "This pickup date is not available.",
    );
  }
  const leadTimeCheck = checkLeadTimeAndWindow({
    now: new Date(),
    date: pickup.date,
    startTime: pickup.startTime,
    leadTimeHours: settings.leadTimeHours,
    bookingWindowDays: settings.bookingWindowDays,
  });
  if (!leadTimeCheck.ok) {
    throw new CheckoutError(
      "PICKUP_SLOT_INVALID",
      leadTimeCheck.reason === "TOO_SOON"
        ? `Pickup needs at least ${settings.leadTimeHours} hours' notice.`
        : "This pickup date is too far ahead to book yet.",
    );
  }

  const slot = await db.pickupSlot.findUnique({
    where: {
      locationId_date_startTime: {
        locationId: pickup.locationId,
        date: new Date(`${pickup.date}T00:00:00`),
        startTime: pickup.startTime,
      },
    },
  });
  if (!slot) {
    throw new CheckoutError("PICKUP_SLOT_INVALID", "This pickup slot no longer exists.");
  }

  // Generate the id upfront so the access token (re-derivable from
  // id+nonce+pepper, see lib/auth/access-token.ts) can be computed before
  // the row is created, same pattern as the pickup token.
  const orderId = randomUUID();
  const accessNonce = randomBytes(16).toString("base64url");
  const accessToken = computeAccessToken(orderId, accessNonce);
  const accessTokenHash = hashAccessToken(accessToken);
  const reservationExpiresAt = new Date(
    Date.now() + settings.reservationMinutes * 60 * 1000,
  );

  const result = await db.$transaction(async (tx) => {
    // Step 3: atomic conditional stock reservation per tracked variant.
    for (const { item } of lineTotals) {
      if (!item.variant.trackInventory) continue;
      const affected = await tx.$executeRaw`
        UPDATE "ProductVariant"
        SET "stockQuantity" = "stockQuantity" - ${item.quantity}
        WHERE "id" = ${item.variantId} AND "stockQuantity" >= ${item.quantity}
      `;
      if (affected === 0) {
        throw new CheckoutError(
          "OUT_OF_STOCK",
          `${item.variant.product.name} (${item.variant.name}) doesn't have enough stock left.`,
          { variantId: item.variantId },
        );
      }
    }

    // Step 4 cont'd: atomic conditional slot reservation.
    const slotAffected = await tx.$executeRaw`
      UPDATE "PickupSlot"
      SET "bookedCount" = "bookedCount" + 1
      WHERE "id" = ${slot.id} AND "bookedCount" < "capacity"
    `;
    if (slotAffected === 0) {
      throw new CheckoutError(
        "PICKUP_SLOT_FULL",
        "This pickup slot just filled up. Please pick another.",
      );
    }

    // Order number: PREFIX-YYYYMMDD-NNNN, sequence = today's order count + 1.
    const now = new Date();
    const dayStart = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
    );
    const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);
    const todayCount = await tx.order.count({
      where: { createdAt: { gte: dayStart, lt: dayEnd } },
    });
    const orderNumber = formatOrderNumber(ORDER_PREFIX, now, todayCount + 1);

    const order = await tx.order.create({
      data: {
        id: orderId,
        orderNumber,
        accessNonce,
        accessTokenHash,
        customerName: customer.name,
        customerEmail: customer.email,
        customerPhone: customer.phone,
        customerNotes: customer.notes,
        subtotalPaise,
        taxPaise,
        totalPaise: subtotalPaise,
        currency: "INR",
        paymentStatus: "CREATED",
        orderStatus: "PENDING_PAYMENT",
        pickupLocationId: pickup.locationId,
        pickupSlotId: slot.id,
        pickupDateSnapshot: new Date(`${pickup.date}T00:00:00`),
        pickupStartSnapshot: pickup.startTime,
        pickupEndSnapshot: slot.endTime,
        reservationExpiresAt,
        items: {
          create: lineTotals.map(({ item, lineTotalPaise }) => ({
            productId: item.variant.productId,
            variantId: item.variantId,
            nameSnapshot: item.variant.product.name,
            variantSnapshot: item.variant.name,
            skuSnapshot: item.variant.sku,
            unitPricePaise: item.variant.pricePaise,
            gstRateBpsSnapshot: item.variant.product.gstRateBps,
            quantity: item.quantity,
            lineTotalPaise,
          })),
        },
      },
    });

    // Step 6: InventoryMovement + OrderStatusHistory.
    for (const { item } of lineTotals) {
      if (!item.variant.trackInventory) continue;
      await tx.inventoryMovement.create({
        data: {
          variantId: item.variantId,
          delta: -item.quantity,
          reason: "ORDER_RESERVED",
          orderId: order.id,
          note: "Reserved at checkout",
        },
      });
    }
    await tx.orderStatusHistory.create({
      data: {
        orderId: order.id,
        fromStatus: null,
        toStatus: "PENDING_PAYMENT",
        note: "Order created",
      },
    });

    // Cart is consumed once its order exists.
    await tx.cartItem.deleteMany({ where: { cartId } });

    return order;
  });

  // Checked after commit (outside the transaction, so a slow email send
  // never holds the stock-reservation row locks) and left for the caller
  // to notify about, to avoid a circular import with notification.service.ts
  // (which itself needs order.service.ts to re-derive access tokens).
  const lowStockVariantIds: string[] = [];
  for (const { item } of lineTotals) {
    if (!item.variant.trackInventory) continue;
    const current = await db.productVariant.findUnique({ where: { id: item.variantId } });
    if (current && current.stockQuantity <= current.lowStockThreshold) {
      lowStockVariantIds.push(item.variantId);
    }
  }

  return {
    orderId: result.id,
    orderNumber: result.orderNumber,
    accessToken,
    totalPaise: result.totalPaise,
    reservationExpiresAt,
    lowStockVariantIds,
  };
}

/**
 * Guest order access (Build Spec Section 9.3): the token in the URL is
 * never stored directly, only its hash — this looks it up the same way
 * admin session tokens work.
 */
export async function getOrderByAccessToken(token: string) {
  const accessTokenHash = hashAccessToken(token);
  return db.order.findUnique({
    where: { accessTokenHash },
    include: {
      items: true,
      pickupLocation: true,
    },
  });
}

/**
 * Re-derives the plaintext access token from an order's stored nonce —
 * used when sending the confirmation email from a code path (e.g. the
 * Razorpay webhook) that never saw the original plaintext token.
 */
export async function getAccessTokenForOrder(orderId: string): Promise<string> {
  const order = await db.order.findUniqueOrThrow({
    where: { id: orderId },
    select: { accessNonce: true },
  });
  return computeAccessToken(orderId, order.accessNonce);
}
