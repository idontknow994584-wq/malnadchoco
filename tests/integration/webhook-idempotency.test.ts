import { randomUUID, createHmac } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { computeAccessToken, hashAccessToken } from "@/lib/auth/access-token";
import {
  cleanupFixture,
  createCheckoutFixture,
  futurePickupDate,
  type TestFixture,
} from "./helpers";

// No real Resend account exists in this environment. Without this mock,
// sendEmail()'s real network path (resend.emails.send) fails and retries
// with backoff (up to ~7.5s) on fake credentials, blowing past vitest's
// default 5s test timeout, and — since the webhook route awaits the
// notification — the retry can still be in flight when the test's own
// afterEach has already deleted the order, causing a stray
// EmailLog_orderId_fkey violation logged after the test has moved on.
vi.mock("@/lib/email/resend-client", () => ({
  resend: {
    emails: {
      send: vi.fn().mockResolvedValue({ data: { id: "test-message-id" }, error: null }),
    },
  },
}));

const { POST: webhookPost } = await import("@/app/api/webhooks/razorpay/route");

/**
 * Build Spec Section 14.3: the webhook must be idempotent two separate
 * ways — (1) the same Razorpay delivery (same x-razorpay-event-id) retried
 * after a timeout must not be processed twice, and (2) a genuinely new
 * delivery for a payment that's already confirmed (confirmPayment's own
 * payment.status check) must be a safe no-op too. Exercises the real
 * route handler directly (no cookies/session dependency here, so no dev
 * server needed) with a real HMAC signature over the raw body, the same
 * way Razorpay signs webhooks.
 */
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

describe("Razorpay webhook idempotency", () => {
  let fixture: TestFixture | undefined;
  let orderId: string | undefined;
  let providerOrderId: string | undefined;
  let eventIds: string[] = [];

  afterEach(async () => {
    if (eventIds.length > 0) {
      await db.paymentWebhookEvent.deleteMany({ where: { eventId: { in: eventIds } } });
      eventIds = [];
    }
    if (fixture) {
      await cleanupFixture(fixture, orderId ? [orderId] : []);
      fixture = undefined;
      orderId = undefined;
      providerOrderId = undefined;
    }
  });

  it("processes a payment.captured event exactly once for a retried delivery (same event id)", async () => {
    fixture = await createCheckoutFixture({
      stockQuantity: 10,
      slotCapacity: 10,
      tag: "webhook-retry",
    });
    orderId = randomUUID();
    providerOrderId = `order_test_${randomUUID()}`;
    const accessNonce = randomUUID();

    await db.order.create({
      data: {
        id: orderId,
        orderNumber: `TEST-${randomUUID()}`,
        accessNonce,
        accessTokenHash: hashAccessToken(computeAccessToken(orderId, accessNonce)),
        customerName: "Webhook Tester",
        customerEmail: "webhook@example.com",
        customerPhone: "9876543210",
        subtotalPaise: 10000,
        totalPaise: 10000,
        pickupLocationId: fixture.locationId,
        pickupSlotId: fixture.slotId,
        pickupDateSnapshot: new Date(`${futurePickupDate()}T00:00:00`),
        pickupStartSnapshot: "10:00",
        pickupEndSnapshot: "11:00",
      },
    });
    await db.payment.create({
      data: {
        orderId,
        provider: "RAZORPAY",
        providerOrderId,
        amountPaise: 10000,
        currency: "INR",
        status: "CREATED",
      },
    });

    const rawBody = JSON.stringify({
      event: "payment.captured",
      payload: {
        payment: {
          entity: { id: `pay_test_${randomUUID()}`, order_id: providerOrderId },
        },
      },
    });
    const eventId = `evt_${randomUUID()}`;
    eventIds.push(eventId);

    const first = await webhookPost(buildWebhookRequest(rawBody, eventId));
    expect(first.status).toBe(200);

    const afterFirst = await db.order.findUniqueOrThrow({ where: { id: orderId } });
    expect(afterFirst.paymentStatus).toBe("SUCCESS");
    expect(afterFirst.orderStatus).toBe("CONFIRMED");

    const second = await webhookPost(buildWebhookRequest(rawBody, eventId));
    expect(second.status).toBe(200);

    const afterSecond = await db.order.findUniqueOrThrow({ where: { id: orderId } });
    expect(afterSecond.paymentStatus).toBe("SUCCESS");
    expect(afterSecond.orderStatus).toBe("CONFIRMED");

    const historyRows = await db.orderStatusHistory.findMany({
      where: { orderId, note: "Payment verified" },
    });
    expect(historyRows.length).toBe(1); // not processed twice

    const eventRows = await db.paymentWebhookEvent.count({ where: { eventId } });
    expect(eventRows).toBe(1);
  });

  it("is a no-op when a different delivery arrives for an already-confirmed payment", async () => {
    fixture = await createCheckoutFixture({
      stockQuantity: 10,
      slotCapacity: 10,
      tag: "webhook-reconfirm",
    });
    orderId = randomUUID();
    providerOrderId = `order_test_${randomUUID()}`;
    const accessNonce = randomUUID();
    const paymentProviderPaymentId = `pay_test_${randomUUID()}`;

    await db.order.create({
      data: {
        id: orderId,
        orderNumber: `TEST-${randomUUID()}`,
        accessNonce,
        accessTokenHash: hashAccessToken(computeAccessToken(orderId, accessNonce)),
        customerName: "Webhook Tester",
        customerEmail: "webhook@example.com",
        customerPhone: "9876543210",
        subtotalPaise: 10000,
        totalPaise: 10000,
        pickupLocationId: fixture.locationId,
        pickupSlotId: fixture.slotId,
        pickupDateSnapshot: new Date(`${futurePickupDate()}T00:00:00`),
        pickupStartSnapshot: "10:00",
        pickupEndSnapshot: "11:00",
      },
    });
    await db.payment.create({
      data: {
        orderId,
        provider: "RAZORPAY",
        providerOrderId,
        amountPaise: 10000,
        currency: "INR",
        status: "CREATED",
      },
    });

    const rawBody = JSON.stringify({
      event: "payment.captured",
      payload: {
        payment: { entity: { id: paymentProviderPaymentId, order_id: providerOrderId } },
      },
    });

    // First delivery confirms the payment for real.
    const firstEventId = `evt_${randomUUID()}`;
    eventIds.push(firstEventId);
    await webhookPost(buildWebhookRequest(rawBody, firstEventId));
    const confirmed = await db.order.findUniqueOrThrow({ where: { id: orderId } });
    expect(confirmed.paymentStatus).toBe("SUCCESS");

    // A second, genuinely different delivery (new event id) for the same
    // payment must not re-run confirmation — confirmPayment's own
    // payment.status === "SUCCESS" check catches this.
    const secondEventId = `evt_${randomUUID()}`;
    eventIds.push(secondEventId);
    const second = await webhookPost(buildWebhookRequest(rawBody, secondEventId));
    expect(second.status).toBe(200);

    const historyRows = await db.orderStatusHistory.findMany({
      where: { orderId, note: "Payment verified" },
    });
    expect(historyRows.length).toBe(1); // still only confirmed once
  });
});
