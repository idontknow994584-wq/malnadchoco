import { db } from "@/lib/db";
import type { OrderStatus } from "@prisma/client";
import { razorpayProvider } from "@/lib/payments/razorpay-provider";
import {
  notifyOrderStatusChange,
  notifyRefund,
  sendOrderConfirmedEmails,
} from "@/services/notification.service";

export class OrderActionError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

export interface OrderListFilters {
  status?: OrderStatus;
  search?: string;
  dateFrom?: string;
  dateTo?: string;
}

// Token-derivation material never needs to leave the server, even to the
// trusted admin UI — there's no legitimate use for it there, so it's
// omitted from every admin-facing order query rather than relied on to
// be ignored by the frontend.
const SENSITIVE_ORDER_FIELDS = {
  accessNonce: true,
  accessTokenHash: true,
  pickupNonce: true,
  pickupTokenHash: true,
} as const;

export async function listOrders(filters: OrderListFilters) {
  return db.order.findMany({
    omit: SENSITIVE_ORDER_FIELDS,
    where: {
      orderStatus: filters.status,
      ...(filters.search
        ? {
            OR: [
              { orderNumber: { contains: filters.search, mode: "insensitive" } },
              { customerName: { contains: filters.search, mode: "insensitive" } },
              { customerEmail: { contains: filters.search, mode: "insensitive" } },
              { customerPhone: { contains: filters.search, mode: "insensitive" } },
            ],
          }
        : {}),
      ...(filters.dateFrom || filters.dateTo
        ? {
            pickupDateSnapshot: {
              ...(filters.dateFrom ? { gte: new Date(filters.dateFrom) } : {}),
              ...(filters.dateTo ? { lte: new Date(filters.dateTo) } : {}),
            },
          }
        : {}),
    },
    include: { pickupLocation: true, items: true },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
}

export async function getOrderDetail(orderId: string) {
  const order = await db.order.findUnique({
    where: { id: orderId },
    omit: SENSITIVE_ORDER_FIELDS,
    include: {
      items: true,
      pickupLocation: true,
      payments: true,
      refunds: true,
      statusHistory: {
        include: { changedByAdmin: { select: { id: true, name: true } } },
        orderBy: { createdAt: "desc" },
      },
      emailLogs: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!order) {
    throw new OrderActionError("NOT_FOUND", "Order not found.");
  }
  return order;
}

/** Build Spec Section 11: staff-driven forward status transitions. */
const FORWARD_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING_PAYMENT: [],
  CONFIRMED: ["PREPARING", "CANCELLED"],
  PREPARING: ["READY_FOR_PICKUP", "CANCELLED"],
  READY_FOR_PICKUP: ["COLLECTED", "CANCELLED"],
  COLLECTED: [],
  CANCELLED: [],
  EXPIRED: [],
};

export async function updateOrderStatus(
  orderId: string,
  toStatus: OrderStatus,
  adminId: string,
  note?: string,
): Promise<void> {
  const order = await db.order.findUniqueOrThrow({ where: { id: orderId } });
  const allowed = FORWARD_TRANSITIONS[order.orderStatus] ?? [];
  if (!allowed.includes(toStatus)) {
    throw new OrderActionError(
      "INVALID_TRANSITION",
      `Can't move an order from ${order.orderStatus} to ${toStatus}.`,
    );
  }
  if (toStatus === "CANCELLED") {
    throw new OrderActionError(
      "USE_CANCEL_ENDPOINT",
      "Cancelling requires the cancel action, so a refund can be issued alongside it.",
    );
  }

  await db.$transaction(async (tx) => {
    await tx.order.update({
      where: { id: orderId },
      data: {
        orderStatus: toStatus,
        ...(toStatus === "COLLECTED"
          ? { collectedAt: new Date(), collectedByAdminId: adminId }
          : {}),
      },
    });
    await tx.orderStatusHistory.create({
      data: {
        orderId,
        fromStatus: order.orderStatus,
        toStatus,
        changedByAdminId: adminId,
        note:
          note ??
          (toStatus === "COLLECTED" ? "Marked collected manually in admin" : undefined),
      },
    });
  });

  if (toStatus === "PREPARING" || toStatus === "READY_FOR_PICKUP") {
    await notifyOrderStatusChange(orderId, toStatus).catch((error: unknown) => {
      console.error("notifyOrderStatusChange failed", error);
    });
  }
}

/**
 * The Razorpay SDK rejects with a plain `{ statusCode, error }` object,
 * not an `Error` instance, so `error.message` doesn't exist on it — only
 * `error.error?.description` (Razorpay's own error body) does, and even
 * that can be absent (e.g. an auth failure before Razorpay returns a body).
 */
function describeGatewayError(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object") {
    const description = (error as { error?: { description?: string } }).error
      ?.description;
    if (description) return description;
    const statusCode = (error as { statusCode?: number }).statusCode;
    if (statusCode) return `Gateway returned HTTP ${statusCode}`;
  }
  return "Unknown gateway error";
}

/**
 * Calls the gateway and records the result. The gateway call is an
 * external, fallible HTTP request — this never throws past its caller;
 * failures are reported back as a boolean so a refund-issuing caller can
 * decide how to surface it (e.g. without undoing an order cancellation
 * that has already committed) instead of crashing the whole request.
 */
async function issueRefund(
  orderId: string,
  payment: { id: string; providerPaymentId: string | null; amountPaise: number },
  adminId: string,
  reason: string,
): Promise<boolean> {
  if (!payment.providerPaymentId) return false;
  let providerRefundId: string;
  try {
    const refund = await razorpayProvider.refund({
      providerPaymentId: payment.providerPaymentId,
      amountPaise: payment.amountPaise,
      reason,
    });
    providerRefundId = refund.providerRefundId;
  } catch (error) {
    await db.orderStatusHistory.create({
      data: {
        orderId,
        fromStatus: "CANCELLED",
        toStatus: "CANCELLED",
        changedByAdminId: adminId,
        note: `Refund attempt failed (payment gateway): ${describeGatewayError(error)} — needs manual retry.`,
      },
    });
    return false;
  }

  await db.$transaction(async (tx) => {
    await tx.refund.create({
      data: {
        paymentId: payment.id,
        orderId,
        providerRefundId,
        amountPaise: payment.amountPaise,
        reason,
        status: "PENDING",
        initiatedByAdminId: adminId,
      },
    });
    await tx.payment.update({ where: { id: payment.id }, data: { status: "REFUNDED" } });
    await tx.order.update({
      where: { id: orderId },
      data: { paymentStatus: "REFUNDED" },
    });
  });
  await notifyRefund(orderId, payment.amountPaise, false).catch((error: unknown) => {
    console.error("notifyRefund failed", error);
  });
  return true;
}

/**
 * Build Spec Section 11.3: cancelling a paid order also refunds it in
 * full. Stock/slot are released back for other customers.
 */
export async function cancelOrder(
  orderId: string,
  adminId: string,
  reason: string,
): Promise<{ refunded: boolean; refundFailed: boolean }> {
  const order = await db.order.findUniqueOrThrow({
    where: { id: orderId },
    include: { items: { include: { variant: true } }, payments: true },
  });
  const allowed = FORWARD_TRANSITIONS[order.orderStatus]?.includes("CANCELLED");
  if (!allowed) {
    throw new OrderActionError(
      "INVALID_TRANSITION",
      `An order in ${order.orderStatus} can't be cancelled.`,
    );
  }

  const successfulPayment = order.payments.find((p) => p.status === "SUCCESS");

  await db.$transaction(async (tx) => {
    for (const item of order.items) {
      if (!item.variant.trackInventory) continue;
      await tx.$executeRaw`
        UPDATE "ProductVariant" SET "stockQuantity" = "stockQuantity" + ${item.quantity}
        WHERE "id" = ${item.variantId}
      `;
      await tx.inventoryMovement.create({
        data: {
          variantId: item.variantId,
          delta: item.quantity,
          reason: "ORDER_RELEASED",
          orderId,
          note: "Released on cancellation",
          adminId,
        },
      });
    }
    await tx.$executeRaw`
      UPDATE "PickupSlot" SET "bookedCount" = GREATEST("bookedCount" - 1, 0) WHERE "id" = ${order.pickupSlotId}
    `;
    await tx.order.update({
      where: { id: orderId },
      data: { orderStatus: "CANCELLED", cancelledAt: new Date(), cancelReason: reason },
    });
    await tx.orderStatusHistory.create({
      data: {
        orderId,
        fromStatus: order.orderStatus,
        toStatus: "CANCELLED",
        changedByAdminId: adminId,
        note: reason,
      },
    });
  });

  let refunded = false;
  if (successfulPayment) {
    refunded = await issueRefund(
      orderId,
      successfulPayment,
      adminId,
      `Order cancelled: ${reason}`,
    );
  }

  await notifyOrderStatusChange(orderId, "CANCELLED").catch((error: unknown) => {
    console.error("notifyOrderStatusChange failed", error);
  });

  return { refunded, refundFailed: Boolean(successfulPayment) && !refunded };
}

/**
 * Retries a refund that failed during cancellation (gateway timeout, rate
 * limit, transient error, etc.) — cancelOrder can't be re-run once the
 * order is already CANCELLED, so this is the only way to finish the job
 * without leaving a customer uncharged-on-paper but never actually
 * refunded.
 */
export async function retryRefund(orderId: string, adminId: string): Promise<void> {
  const order = await db.order.findUniqueOrThrow({
    where: { id: orderId },
    include: { payments: true },
  });
  if (order.orderStatus !== "CANCELLED" || order.paymentStatus !== "SUCCESS") {
    throw new OrderActionError(
      "NOTHING_TO_REFUND",
      "This order has no pending refund to retry.",
    );
  }
  const successfulPayment = order.payments.find((p) => p.status === "SUCCESS");
  if (!successfulPayment) {
    throw new OrderActionError(
      "NOTHING_TO_REFUND",
      "No successful payment found for this order.",
    );
  }
  const refunded = await issueRefund(
    orderId,
    successfulPayment,
    adminId,
    `Order cancelled: ${order.cancelReason ?? "no reason recorded"} (refund retried)`,
  );
  if (!refunded) {
    throw new OrderActionError(
      "REFUND_FAILED",
      "The refund attempt failed again — check the payment gateway and try again.",
    );
  }
}

export async function addOrderNote(
  orderId: string,
  adminId: string,
  note: string,
): Promise<void> {
  const order = await db.order.findUniqueOrThrow({ where: { id: orderId } });
  await db.orderStatusHistory.create({
    data: {
      orderId,
      fromStatus: order.orderStatus,
      toStatus: order.orderStatus,
      changedByAdminId: adminId,
      note: `Note: ${note}`,
    },
  });
}

/** Re-sends the ORDER_CONFIRMED email on demand, e.g. after a FAILED EmailLog entry (Section 16.1). */
export async function resendOrderConfirmedEmail(orderId: string): Promise<void> {
  const order = await db.order.findUniqueOrThrow({ where: { id: orderId } });
  if (
    order.paymentStatus !== "SUCCESS" &&
    order.paymentStatus !== "PARTIALLY_REFUNDED" &&
    order.paymentStatus !== "REFUNDED"
  ) {
    throw new OrderActionError(
      "NOT_CONFIRMED",
      "This order was never confirmed — nothing to resend.",
    );
  }
  await sendOrderConfirmedEmails(orderId);
}
