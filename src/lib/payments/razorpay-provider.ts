import Razorpay from "razorpay";
import { validatePaymentVerification } from "razorpay/dist/utils/razorpay-utils";
import { env } from "@/lib/env";
import type {
  CreateOrderParams,
  CreateOrderResult,
  PaymentProvider,
  RefundParams,
  RefundResult,
  VerifyPaymentParams,
} from "@/lib/payments/provider";

const client = new Razorpay({
  key_id: env.RAZORPAY_KEY_ID,
  key_secret: env.RAZORPAY_KEY_SECRET,
});

export class RazorpayProvider implements PaymentProvider {
  async createOrder(params: CreateOrderParams): Promise<CreateOrderResult> {
    const order = await client.orders.create({
      amount: params.amountPaise,
      currency: "INR",
      receipt: params.receipt,
      notes: params.notes,
    });
    return { providerOrderId: order.id };
  }

  verifyPayment(params: VerifyPaymentParams): boolean {
    return validatePaymentVerification(
      { order_id: params.providerOrderId, payment_id: params.providerPaymentId },
      params.signature,
      env.RAZORPAY_KEY_SECRET,
    );
  }

  verifyWebhook(rawBody: string, signature: string): boolean {
    return Razorpay.validateWebhookSignature(
      rawBody,
      signature,
      env.RAZORPAY_WEBHOOK_SECRET,
    );
  }

  async refund(params: RefundParams): Promise<RefundResult> {
    const refund = await client.payments.refund(params.providerPaymentId, {
      amount: params.amountPaise,
      notes: params.reason ? { reason: params.reason } : undefined,
    });
    return { providerRefundId: refund.id };
  }
}

export const razorpayProvider = new RazorpayProvider();
export { client as razorpayClient };
