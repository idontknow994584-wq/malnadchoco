import { describe, expect, it } from "vitest";
import { createHmac } from "node:crypto";
import {
  validatePaymentVerification,
  validateWebhookSignature,
} from "razorpay/dist/utils/razorpay-utils";

/**
 * Build Spec Section 14.2 step 4 / 14.3: these are the exact HMAC
 * verification functions razorpay-provider.ts delegates to. No live
 * Razorpay account is needed to test them — they're pure crypto, and we
 * can compute a valid signature ourselves the same way Razorpay does.
 */
describe("Razorpay payment signature verification", () => {
  const secret = "test_key_secret";

  it("accepts a correctly computed signature", () => {
    const orderId = "order_abc123";
    const paymentId = "pay_xyz789";
    const signature = createHmac("sha256", secret)
      .update(`${orderId}|${paymentId}`)
      .digest("hex");

    expect(
      validatePaymentVerification(
        { order_id: orderId, payment_id: paymentId },
        signature,
        secret,
      ),
    ).toBe(true);
  });

  it("rejects a tampered signature", () => {
    const orderId = "order_abc123";
    const paymentId = "pay_xyz789";
    const validSignature = createHmac("sha256", secret)
      .update(`${orderId}|${paymentId}`)
      .digest("hex");
    const tampered =
      validSignature.slice(0, -1) + (validSignature.at(-1) === "0" ? "1" : "0");

    expect(
      validatePaymentVerification(
        { order_id: orderId, payment_id: paymentId },
        tampered,
        secret,
      ),
    ).toBe(false);
  });

  it("rejects a signature computed with the wrong secret", () => {
    const orderId = "order_abc123";
    const paymentId = "pay_xyz789";
    const signature = createHmac("sha256", "wrong_secret")
      .update(`${orderId}|${paymentId}`)
      .digest("hex");

    expect(
      validatePaymentVerification(
        { order_id: orderId, payment_id: paymentId },
        signature,
        secret,
      ),
    ).toBe(false);
  });

  it("rejects a signature for a different order/payment id pair", () => {
    const signature = createHmac("sha256", secret)
      .update("order_abc123|pay_xyz789")
      .digest("hex");

    expect(
      validatePaymentVerification(
        { order_id: "order_other", payment_id: "pay_xyz789" },
        signature,
        secret,
      ),
    ).toBe(false);
  });
});

describe("Razorpay webhook signature verification", () => {
  const secret = "test_webhook_secret";

  it("accepts a correctly computed webhook signature over the raw body", () => {
    const rawBody = JSON.stringify({ event: "payment.captured", payload: {} });
    const signature = createHmac("sha256", secret).update(rawBody).digest("hex");

    expect(validateWebhookSignature(rawBody, signature, secret)).toBe(true);
  });

  it("rejects a webhook signature if the body is modified after signing", () => {
    const rawBody = JSON.stringify({ event: "payment.captured", payload: {} });
    const signature = createHmac("sha256", secret).update(rawBody).digest("hex");
    const modifiedBody = JSON.stringify({ event: "payment.failed", payload: {} });

    expect(validateWebhookSignature(modifiedBody, signature, secret)).toBe(false);
  });

  it("rejects a webhook signature computed with the wrong secret", () => {
    const rawBody = JSON.stringify({ event: "payment.captured", payload: {} });
    const signature = createHmac("sha256", "wrong_secret").update(rawBody).digest("hex");

    expect(validateWebhookSignature(rawBody, signature, secret)).toBe(false);
  });
});
