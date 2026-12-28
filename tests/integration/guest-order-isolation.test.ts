import { randomUUID } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { computeAccessToken } from "@/lib/auth/access-token";
import { getOrderByAccessToken } from "@/services/order.service";
import {
  cleanupFixture,
  createCheckoutFixture,
  createOrderWithPayment,
  type TestFixture,
} from "./helpers";

/**
 * Build Spec Section 9.3: a guest tracks their order only via an
 * unguessable token in the URL, never by id or email — so one order's
 * token must never return a different order, and a guessed/garbage token
 * must return nothing at all, not an error that leaks whether an id exists.
 */
describe("Guest order access token isolation", () => {
  let fixtureA: TestFixture | undefined;
  let fixtureB: TestFixture | undefined;
  let orderIds: string[] = [];

  afterEach(async () => {
    if (fixtureA) await cleanupFixture(fixtureA, orderIds);
    if (fixtureB) await cleanupFixture(fixtureB, []);
    fixtureA = undefined;
    fixtureB = undefined;
    orderIds = [];
  });

  it("returns the correct order for its own token", async () => {
    fixtureA = await createCheckoutFixture({
      stockQuantity: 5,
      slotCapacity: 5,
      tag: "guest-own-token",
    });
    const orderId = randomUUID();
    orderIds.push(orderId);
    await createOrderWithPayment({
      fixture: fixtureA,
      orderId,
      providerOrderId: `order_test_${randomUUID()}`,
      amountPaise: 10000,
    });
    const order = await db.order.findUniqueOrThrow({ where: { id: orderId } });

    const token = computeAccessToken(orderId, order.accessNonce);
    const found = await getOrderByAccessToken(token);
    expect(found?.id).toBe(orderId);
  });

  it("never returns a different order when given that order's own token", async () => {
    fixtureA = await createCheckoutFixture({
      stockQuantity: 5,
      slotCapacity: 5,
      tag: "guest-isolation-a",
    });
    fixtureB = await createCheckoutFixture({
      stockQuantity: 5,
      slotCapacity: 5,
      tag: "guest-isolation-b",
    });
    const orderIdA = randomUUID();
    const orderIdB = randomUUID();
    orderIds.push(orderIdA, orderIdB);
    await createOrderWithPayment({
      fixture: fixtureA,
      orderId: orderIdA,
      providerOrderId: `order_test_${randomUUID()}`,
      amountPaise: 10000,
    });
    await createOrderWithPayment({
      fixture: fixtureB,
      orderId: orderIdB,
      providerOrderId: `order_test_${randomUUID()}`,
      amountPaise: 20000,
    });
    const orderB = await db.order.findUniqueOrThrow({ where: { id: orderIdB } });

    // B's genuine token must only ever resolve to B, never leak A's data.
    const tokenB = computeAccessToken(orderIdB, orderB.accessNonce);
    const found = await getOrderByAccessToken(tokenB);
    expect(found?.id).toBe(orderIdB);
    expect(found?.id).not.toBe(orderIdA);

    // Swapping in A's id with B's nonce (a guess an attacker might try)
    // produces a token that matches neither order's stored hash.
    const guessedToken = computeAccessToken(orderIdA, orderB.accessNonce);
    const guessResult = await getOrderByAccessToken(guessedToken);
    expect(guessResult).toBeNull();
  });

  it("returns null for a well-formed but unknown/guessed token", async () => {
    const result = await getOrderByAccessToken("not-a-real-token-" + randomUUID());
    expect(result).toBeNull();
  });
});
