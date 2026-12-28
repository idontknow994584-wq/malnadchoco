import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/api-error";
import { isTrustedOrigin } from "@/lib/csrf";
import { db } from "@/lib/db";
import { razorpayProvider } from "@/lib/payments/razorpay-provider";
import {
  confirmPayment,
  PaymentServiceError,
  processLateRefund,
} from "@/services/payment.service";
import {
  notifyOrderConfirmed,
  notifyPaymentIssue,
} from "@/services/notification.service";

const bodySchema = z.object({
  razorpay_order_id: z.string().min(1),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().min(1),
});

/**
 * Build Spec Section 14.2 step 4: the browser posts the Razorpay Checkout
 * result here. HMAC-verified server-side, then confirmPayment() runs —
 * the same function the webhook calls, so whichever arrives first wins
 * and the second is a no-op (Section 14.4).
 */
export async function POST(request: Request) {
  if (!isTrustedOrigin(request)) {
    return apiError(403, "FORBIDDEN_ORIGIN", "Request origin not allowed.");
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Invalid payment verification payload.");
  }

  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = parsed.data;

  const signatureOk = razorpayProvider.verifyPayment({
    providerOrderId: razorpay_order_id,
    providerPaymentId: razorpay_payment_id,
    signature: razorpay_signature,
  });
  if (!signatureOk) {
    return apiError(400, "INVALID_SIGNATURE", "Payment signature verification failed.");
  }

  const payment = await db.payment.findUnique({
    where: { providerOrderId: razorpay_order_id },
  });
  if (!payment) {
    return apiError(404, "NOT_FOUND", "No matching order found.");
  }

  try {
    const result = await confirmPayment({
      providerOrderId: razorpay_order_id,
      providerPaymentId: razorpay_payment_id,
      amountPaise: payment.amountPaise,
      currency: payment.currency,
    });
    // Email sending is best-effort: it must never turn a real payment
    // confirmation into an error response to the browser. notifyOrderConfirmed
    // is guarded against double-send, so it's safe even on "already_confirmed"
    // (e.g. the webhook confirmed first but couldn't derive the access
    // token to email the customer — this call still can). Awaited, not
    // fire-and-forget: a serverless function can be frozen the instant the
    // response is returned, so unawaited work after it is not guaranteed to run.
    try {
      if (result.status === "late_refund_required") {
        await processLateRefund(result.orderId, result.paymentId);
      } else if (result.status === "confirmed" || result.status === "late_reconfirmed") {
        await notifyOrderConfirmed(result.orderId);
      } else if (result.status === "already_confirmed") {
        await notifyOrderConfirmed(payment.orderId);
      } else if (result.status === "amount_mismatch") {
        await notifyPaymentIssue(
          result.orderId,
          "A payment's amount or currency didn't match its order and was flagged for manual review.",
        );
      }
    } catch (error) {
      console.error("Post-confirmation notification failed", error);
    }
    return NextResponse.json({ status: result.status });
  } catch (error) {
    if (error instanceof PaymentServiceError) {
      return apiError(400, error.code, error.message);
    }
    throw error;
  }
}
