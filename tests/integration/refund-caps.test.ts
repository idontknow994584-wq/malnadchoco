import { randomUUID, createHmac } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import {
  cleanupFixture,
  createCheckoutFixture,
  createOrderWithPayment,
  type TestFixture,
} from "./helpers";

// Same reasoning as webhook-idempotency.test.ts: no real Resend account
// exists here, so the notification call inside the webhook route must be
// mocked or it retries against fake credentials and blows the test timeout.
vi.mock("@/lib/email/resend-client", () => ({
  resend: {
    emails: {
      send: vi.fn().mockResolvedValue({ data: { id: "test-message-id" }, error: null }),
    },
  },
}));

const { POST: webhookPost } = await import("@/app/api/webhooks/razorpay/route");

function signBody(rawBody: string): string {
  return createHmac("sha256", env.RAZORPAY_WEBHOOK_SECRET).update(rawBody).digest("hex");
}

function buildWebhookRequest(rawBody: string, eventId: string): Request {
  return new Request("http://localhost/api/webhooks/razorpay", {
    method: "POST",
    headers: {
      "x-razorpay-signature": signBody(rawBody),
      "x-razorpay-event-id": eventId,
    },
    body: rawBody,
  });
}

/**
 * The refund.processed webhook handler (src/app/api/webhooks/razorpay/route.ts)
 * sums every PROCESSED refund against the payment and only marks the
 * order/payment REFUNDED once that sum reaches the original amount —
 * otherwise it's PARTIALLY_REFUNDED. This is the cap: a refund total can
 * never silently exceed what was actually paid, and a partial refund
 * must never be mistaken for a full one.
 */
describe("Refund webhook caps a payment's refunded total against what was paid", () => {
  let fixture: TestFixture | undefined;
  let orderIds: string[] = [];
  let eventIds: string[] = [];

  afterEach(async () => {
    if (eventIds.length > 0) {
      await db.paymentWebhookEvent.deleteMany({ where: { eventId: { in: eventIds } } });
      eventIds = [];
    }
    if (fixture) {
      await cleanupFixture(fixture, orderIds);
      fixture = undefined;
      orderIds = [];
    }
  });

  it("marks PARTIALLY_REFUNDED when the refunded total is less than the amount paid", async () => {
    fixture = await createCheckoutFixture({
      stockQuantity: 10,
      slotCapacity: 10,
      tag: "refund-partial",
    });
    const orderId = randomUUID();
    orderIds.push(orderId);
    const providerOrderId = `order_test_${randomUUID()}`;
    await createOrderWithPayment({
      fixture,
      orderId,
      providerOrderId,
      amountPaise: 10000,
      orderStatus: "CONFIRMED",
      paymentStatus: "SUCCESS",
    });
    const payment = await db.payment.findUniqueOrThrow({ where: { providerOrderId } });

    const providerRefundId = `rfnd_test_${randomUUID()}`;
    await db.refund.create({
      data: {
        paymentId: payment.id,
        orderId,
        providerRefundId,
        amountPaise: 4000, // less than the 10000 paid
        status: "PENDING",
      },
    });

    const rawBody = JSON.stringify({
      event: "refund.processed",
      payload: { refund: { entity: { id: providerRefundId } } },
    });
    const eventId = `evt_${randomUUID()}`;
    eventIds.push(eventId);
    const response = await webhookPost(buildWebhookRequest(rawBody, eventId));
    expect(response.status).toBe(200);

    const updatedPayment = await db.payment.findUniqueOrThrow({
      where: { id: payment.id },
    });
    expect(updatedPayment.status).toBe("PARTIALLY_REFUNDED");
    const updatedOrder = await db.order.findUniqueOrThrow({ where: { id: orderId } });
    expect(updatedOrder.paymentStatus).toBe("PARTIALLY_REFUNDED");
  });

  it("marks REFUNDED once the refunded total reaches the amount paid, never beyond", async () => {
    fixture = await createCheckoutFixture({
      stockQuantity: 10,
      slotCapacity: 10,
      tag: "refund-full",
    });
    const orderId = randomUUID();
    orderIds.push(orderId);
    const providerOrderId = `order_test_${randomUUID()}`;
    await createOrderWithPayment({
      fixture,
      orderId,
      providerOrderId,
      amountPaise: 10000,
      orderStatus: "CONFIRMED",
      paymentStatus: "SUCCESS",
    });
    const payment = await db.payment.findUniqueOrThrow({ where: { providerOrderId } });

    // Two partial refunds that together exactly reach the cap.
    const firstRefundId = `rfnd_test_${randomUUID()}`;
    await db.refund.create({
      data: {
        paymentId: payment.id,
        orderId,
        providerRefundId: firstRefundId,
        amountPaise: 6000,
        status: "PENDING",
      },
    });
    const secondRefundId = `rfnd_test_${randomUUID()}`;
    await db.refund.create({
      data: {
        paymentId: payment.id,
        orderId,
        providerRefundId: secondRefundId,
        amountPaise: 4000,
        status: "PENDING",
      },
    });

    const firstEventId = `evt_${randomUUID()}`;
    eventIds.push(firstEventId);
    await webhookPost(
      buildWebhookRequest(
        JSON.stringify({
          event: "refund.processed",
          payload: { refund: { entity: { id: firstRefundId } } },
        }),
        firstEventId,
      ),
    );
    const afterFirst = await db.payment.findUniqueOrThrow({ where: { id: payment.id } });
    expect(afterFirst.status).toBe("PARTIALLY_REFUNDED");

    const secondEventId = `evt_${randomUUID()}`;
    eventIds.push(secondEventId);
    await webhookPost(
      buildWebhookRequest(
        JSON.stringify({
          event: "refund.processed",
          payload: { refund: { entity: { id: secondRefundId } } },
        }),
        secondEventId,
      ),
    );

    const afterSecond = await db.payment.findUniqueOrThrow({ where: { id: payment.id } });
    expect(afterSecond.status).toBe("REFUNDED");
    const order = await db.order.findUniqueOrThrow({ where: { id: orderId } });
    expect(order.paymentStatus).toBe("REFUNDED");

    const totalRefunded = await db.refund.aggregate({
      where: { paymentId: payment.id, status: "PROCESSED" },
      _sum: { amountPaise: true },
    });
    expect(totalRefunded._sum.amountPaise).toBe(10000); // never exceeds what was paid
  });
});
