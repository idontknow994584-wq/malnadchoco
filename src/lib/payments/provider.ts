/**
 * Payment gateway abstraction (Build Spec Section 14.1). Razorpay is the
 * default implementation (razorpay-provider.ts); if the owner ever picks
 * a different gateway, it implements this same interface.
 */
export interface CreateOrderParams {
  amountPaise: number;
  receipt: string;
  notes?: Record<string, string>;
}

export interface CreateOrderResult {
  providerOrderId: string;
}

export interface VerifyPaymentParams {
  providerOrderId: string;
  providerPaymentId: string;
  signature: string;
}

export interface RefundParams {
  providerPaymentId: string;
  amountPaise: number;
  reason?: string;
}

export interface RefundResult {
  providerRefundId: string;
}

export interface PaymentProvider {
  createOrder(params: CreateOrderParams): Promise<CreateOrderResult>;
  /** HMAC-verifies the signature the browser returns after Razorpay Checkout succeeds. */
  verifyPayment(params: VerifyPaymentParams): boolean;
  /** HMAC-verifies a webhook's raw body against its signature header. */
  verifyWebhook(rawBody: string, signature: string): boolean;
  refund(params: RefundParams): Promise<RefundResult>;
}
