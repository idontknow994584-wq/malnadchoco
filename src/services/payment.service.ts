import { db } from "@/lib/db";
import { randomBytes, createHash, createHmac } from "node:crypto";
import { env } from "@/lib/env";
import { notifyLatePaymentRefunded } from "@/services/notification.service";

export class PaymentServiceError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

/**
 * The pickup QR token is a function of (orderId, nonce, pepper) — never
 * stored in readable form, only its SHA-256 (Section 15.2). Exported so
 * the order tracking / QR-rendering pages (Milestone 7) can recompute the
 * same token from the stored nonce without ever persisting it.
 */
export function computePickupToken(orderId: string, nonce: string): string {
  return createHmac("sha256", env.PICKUP_TOKEN_PEPPER)
    .update(orderId + nonce)
    .digest("base64url");
}

/** Generates the pickup QR token the moment a payment is confirmed (Section 15.2). */
function generatePickupToken(orderId: string): { nonce: string; tokenHash: string } {
  const nonce = randomBytes(16).toString("base64url");
  const token = computePickupToken(orderId, nonce);
  const tokenHash = createHash("sha256").update(token).digest("hex");
  return { nonce, tokenHash };
}

export interface ConfirmPaymentParams {
  providerOrderId: string;
  providerPaymentId: string;
  amountPaise: number;
  currency: string;
  method?: string;
  rawResponse?: unknown;
}

export type ConfirmPaymentResult =
  | { status: "already_confirmed" }
  | { status: "confirmed"; orderId: string }
  | { status: "amount_mismatch"; orderId: string }
  | { status: "late_reconfirmed"; orderId: string }
  | { status: "late_refund_required"; orderId: string; paymentId: string };

/**
 * Build Spec Section 8.5: the single function both the browser-verify
 * route and the webhook route call, so whichever arrives first confirms
 * and the second is always a safe no-op (idempotent).
 */
export async function confirmPayment(
  params: ConfirmPaymentParams,
): Promise<ConfirmPaymentResult> {
  return db.$transaction(async (tx) => {
    const payment = await tx.payment.findUnique({
      where: { providerOrderId: params.providerOrderId },
    });
    if (!payment) {
      throw new PaymentServiceError(
        "PAYMENT_NOT_FOUND",
        "No payment found for this order.",
      );
    }

    // Step 2: already confirmed — idempotent no-op.
    if (payment.status === "SUCCESS") {
      return { status: "already_confirmed" as const };
    }

    const order = await tx.order.findUnique({ where: { id: payment.orderId } });
    if (!order) {
      throw new PaymentServiceError("ORDER_NOT_FOUND", "Order not found.");
    }
    // Lock the order row for the rest of this transaction.
    await tx.$queryRaw`SELECT 1 FROM "Order" WHERE "id" = ${order.id} FOR UPDATE`;

    // Step 3: amount/currency must match exactly.
    if (
      payment.amountPaise !== params.amountPaise ||
      params.currency !== order.currency
    ) {
      await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: "FAILED",
          failureReason: "Amount or currency mismatch",
          providerPaymentId: params.providerPaymentId,
          rawResponse: (params.rawResponse ?? undefined) as never,
        },
      });
      await tx.orderStatusHistory.create({
        data: {
          orderId: order.id,
          fromStatus: order.orderStatus,
          toStatus: order.orderStatus,
          note: "Payment amount/currency mismatch — flagged for review",
        },
      });
      return { status: "amount_mismatch" as const, orderId: order.id };
    }

    // Late payment on an already-expired reservation (Section 8.5): try
    // to re-reserve; if that's not possible, this function's caller is
    // expected to trigger an automatic refund (see late_refund_required).
    if (order.orderStatus === "EXPIRED") {
      const reReserved = await tryReReserve(tx, order.id);
      if (!reReserved) {
        await tx.payment.update({
          where: { id: payment.id },
          data: {
            status: "SUCCESS",
            providerPaymentId: params.providerPaymentId,
            method: params.method,
            signatureVerified: true,
            rawResponse: (params.rawResponse ?? undefined) as never,
          },
        });
        return {
          status: "late_refund_required" as const,
          orderId: order.id,
          paymentId: payment.id,
        };
      }
    }

    await tx.payment.update({
      where: { id: payment.id },
      data: {
        status: "SUCCESS",
        providerPaymentId: params.providerPaymentId,
        method: params.method,
        signatureVerified: true,
        rawResponse: (params.rawResponse ?? undefined) as never,
      },
    });

    const { nonce, tokenHash } = generatePickupToken(order.id);

    await tx.order.update({
      where: { id: order.id },
      data: {
        paymentStatus: "SUCCESS",
        orderStatus: "CONFIRMED",
        pickupNonce: nonce,
        pickupTokenHash: tokenHash,
        pickupTokenIssuedAt: new Date(),
      },
    });

    await tx.orderStatusHistory.create({
      data: {
        orderId: order.id,
        fromStatus: order.orderStatus,
        toStatus: "CONFIRMED",
        note: "Payment verified",
      },
    });

    return {
      status:
        order.orderStatus === "EXPIRED"
          ? ("late_reconfirmed" as const)
          : ("confirmed" as const),
      orderId: order.id,
    };
  });
}

/**
 * Attempts to re-reserve stock and the pickup slot for an order whose
 * reservation already expired, inside the same transaction as payment
 * confirmation (Section 8.5's "late payment" scenario).
 */
async function tryReReserve(
  tx: Parameters<Parameters<typeof db.$transaction>[0]>[0],
  orderId: string,
): Promise<boolean> {
  const order = await tx.order.findUniqueOrThrow({
    where: { id: orderId },
    include: { items: true },
  });

  for (const item of order.items) {
    const variant = await tx.productVariant.findUnique({ where: { id: item.variantId } });
    if (!variant?.trackInventory) continue;
    const affected = await tx.$executeRaw`
      UPDATE "ProductVariant"
      SET "stockQuantity" = "stockQuantity" - ${item.quantity}
      WHERE "id" = ${item.variantId} AND "stockQuantity" >= ${item.quantity}
    `;
    if (affected === 0) return false;
  }

  const slotAffected = await tx.$executeRaw`
    UPDATE "PickupSlot"
    SET "bookedCount" = "bookedCount" + 1
    WHERE "id" = ${order.pickupSlotId} AND "bookedCount" < "capacity"
  `;
  if (slotAffected === 0) return false;

  for (const item of order.items) {
    await tx.inventoryMovement.upsert({
      where: {
        orderId_variantId_reason: {
          orderId,
          variantId: item.variantId,
          reason: "ORDER_RESERVED",
        },
      },
      update: {},
      create: {
        variantId: item.variantId,
        delta: -item.quantity,
        reason: "ORDER_RESERVED",
        orderId,
        note: "Re-reserved: late payment after expiry",
      },
    });
  }

  return true;
}

/**
 * Section 8.5's "late payment, can't re-reserve" branch: the money was
 * genuinely captured but the order can't be honoured, so it's refunded
 * automatically. Called by the verify/webhook route right after
 * confirmPayment() returns `late_refund_required`.
 */
export async function processLateRefund(
  orderId: string,
  paymentId: string,
): Promise<void> {
  const { razorpayProvider } = await import("@/lib/payments/razorpay-provider");
  const payment = await db.payment.findUniqueOrThrow({ where: { id: paymentId } });

  const refund = await razorpayProvider.refund({
    providerPaymentId: payment.providerPaymentId!,
    amountPaise: payment.amountPaise,
    reason: "Order expired before payment arrived; stock/slot could not be re-reserved",
  });

  await db.$transaction(async (tx) => {
    await tx.refund.create({
      data: {
        paymentId,
        orderId,
        providerRefundId: refund.providerRefundId,
        amountPaise: payment.amountPaise,
        reason: "Late payment after reservation expiry",
        status: "PENDING",
      },
    });
    await tx.orderStatusHistory.create({
      data: {
        orderId,
        fromStatus: "EXPIRED",
        toStatus: "EXPIRED",
        note: "Automatic refund initiated: payment arrived after the reservation expired",
      },
    });
  });

  await notifyLatePaymentRefunded(orderId);
}
