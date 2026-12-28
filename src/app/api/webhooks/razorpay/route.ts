import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { razorpayProvider } from "@/lib/payments/razorpay-provider";
import { confirmPayment, processLateRefund } from "@/services/payment.service";
import {
  notifyOrderConfirmed,
  notifyPaymentIssue,
  notifyRefund,
} from "@/services/notification.service";

/**
 * Build Spec Section 14.3. The independent backup to the browser's
 * /api/payments/verify call — whichever arrives first confirms via the
 * same confirmPayment(), the second is a no-op.
 */
export async function POST(request: Request) {
  const rawBody = await request.text(); // never parse before verifying
  const signature = request.headers.get("x-razorpay-signature");
  const eventId = request.headers.get("x-razorpay-event-id");

  if (!signature || !eventId) {
    return NextResponse.json({ error: "Missing signature or event id" }, { status: 400 });
  }

  if (!razorpayProvider.verifyWebhook(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  const existing = await db.paymentWebhookEvent.findUnique({ where: { eventId } });
  if (existing) {
    return NextResponse.json({ ok: true }); // already processed, idempotent no-op
  }

  const payload = JSON.parse(rawBody);
  const eventType: string = payload.event;

  const eventRecord = await db.paymentWebhookEvent.create({
    data: {
      provider: "RAZORPAY",
      eventId,
      eventType,
      payload,
      signatureValid: true,
      status: "RECEIVED",
    },
  });

  try {
    switch (eventType) {
      case "payment.authorized":
        // Logged only — payment.captured/order.paid is what confirms.
        break;

      case "payment.captured":
      case "order.paid": {
        // Both events include the payment entity (confirmed against
        // Razorpay's webhook payload docs); order_id lives on it, not on
        // a separate payload.order in payment.captured.
        const paymentEntity = payload.payload.payment?.entity;
        if (paymentEntity?.id && paymentEntity?.order_id) {
          const payment = await db.payment.findUnique({
            where: { providerOrderId: paymentEntity.order_id },
          });
          if (payment) {
            const result = await confirmPayment({
              providerOrderId: paymentEntity.order_id,
              providerPaymentId: paymentEntity.id,
              amountPaise: payment.amountPaise,
              currency: payment.currency,
            });
            // Best-effort: must never fail the webhook (which would make
            // Razorpay retry a payment that's already genuinely confirmed).
            try {
              if (result.status === "late_refund_required") {
                await processLateRefund(result.orderId, result.paymentId);
              } else if (
                result.status === "confirmed" ||
                result.status === "late_reconfirmed"
              ) {
                await notifyOrderConfirmed(result.orderId);
              } else if (result.status === "already_confirmed") {
                await notifyOrderConfirmed(payment.orderId);
              } else if (result.status === "amount_mismatch") {
                await notifyPaymentIssue(
                  result.orderId,
                  "A payment's amount or currency didn't match its order and was flagged for manual review.",
                );
              }
            } catch (notifyError) {
              console.error("Post-confirmation notification failed", notifyError);
            }
          }
        }
        break;
      }

      case "payment.failed": {
        const entity = payload.payload.payment.entity;
        await db.payment.updateMany({
          where: { providerOrderId: entity.order_id },
          data: {
            status: "FAILED",
            failureReason: entity.error_description ?? "Payment failed",
          },
        });
        break;
      }

      case "refund.processed": {
        const entity = payload.payload.refund.entity;
        const { orderId, refundAmountPaise } = await db.$transaction(async (tx) => {
          const refund = await tx.refund.update({
            where: { providerRefundId: entity.id },
            data: { status: "PROCESSED" },
          });
          const payment = await tx.payment.findUniqueOrThrow({
            where: { id: refund.paymentId },
          });
          const totalRefunded = await tx.refund.aggregate({
            where: { paymentId: payment.id, status: "PROCESSED" },
            _sum: { amountPaise: true },
          });
          const refundedPaise = totalRefunded._sum.amountPaise ?? 0;
          await tx.payment.update({
            where: { id: payment.id },
            data: {
              status:
                refundedPaise >= payment.amountPaise ? "REFUNDED" : "PARTIALLY_REFUNDED",
            },
          });
          await tx.order.update({
            where: { id: refund.orderId },
            data: {
              paymentStatus:
                refundedPaise >= payment.amountPaise ? "REFUNDED" : "PARTIALLY_REFUNDED",
            },
          });
          return { orderId: refund.orderId, refundAmountPaise: refund.amountPaise };
        });
        try {
          await notifyRefund(orderId, refundAmountPaise, true);
        } catch (notifyError) {
          console.error("notifyRefund failed", notifyError);
        }
        break;
      }

      case "refund.failed": {
        const entity = payload.payload.refund.entity;
        await db.refund.updateMany({
          where: { providerRefundId: entity.id },
          data: { status: "FAILED" },
        });
        break;
      }

      default:
        await db.paymentWebhookEvent.update({
          where: { id: eventRecord.id },
          data: { status: "IGNORED" },
        });
        return NextResponse.json({ ok: true });
    }

    await db.paymentWebhookEvent.update({
      where: { id: eventRecord.id },
      data: { status: "PROCESSED", processedAt: new Date() },
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    await db.paymentWebhookEvent.update({
      where: { id: eventRecord.id },
      data: {
        status: "FAILED",
        error: error instanceof Error ? error.message : "Unknown error",
      },
    });
    // 500 so Razorpay retries (Section 14.3).
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }
}
