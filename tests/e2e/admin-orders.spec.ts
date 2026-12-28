import { randomUUID } from "node:crypto";
import { test, expect } from "@playwright/test";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/auth/password";
import {
  cleanupFixture,
  createCheckoutFixture,
  createOrderWithPayment,
  type TestFixture,
} from "../integration/helpers";

/**
 * Build Spec Section 19.1: admin login → order view → status change, in a
 * real browser. The test account is STAFF with totpEnabled left false —
 * only OWNER is forced to enrol TOTP at first login (Section 9.1), so a
 * STAFF/MANAGER account that hasn't opted in signs in in one step, same
 * as any real STAFF/MANAGER account would.
 */
const TEST_PASSWORD = "Test-Password-123!";

let fixture: TestFixture;
let orderId: string;
let adminId: string;
let adminEmail: string;
let orderNumber: string;

test.beforeAll(async () => {
  fixture = await createCheckoutFixture({
    stockQuantity: 5,
    slotCapacity: 5,
    tag: "e2e-admin-orders",
  });
  orderId = randomUUID();
  await createOrderWithPayment({
    fixture,
    orderId,
    providerOrderId: `order_test_${randomUUID()}`,
    amountPaise: 10000,
    orderStatus: "CONFIRMED",
    paymentStatus: "SUCCESS",
  });
  const order = await db.order.findUniqueOrThrow({ where: { id: orderId } });
  orderNumber = order.orderNumber;

  adminEmail = `e2e-admin-${randomUUID()}@example.com`;
  const admin = await db.adminUser.create({
    data: {
      name: "E2E Staff Tester",
      email: adminEmail,
      passwordHash: await hashPassword(TEST_PASSWORD),
      role: "STAFF",
      isActive: true,
      totpEnabled: false,
    },
  });
  adminId = admin.id;
});

test.afterAll(async () => {
  await db.adminSession.deleteMany({ where: { adminId } });
  await db.adminUser.deleteMany({ where: { id: adminId } });
  await cleanupFixture(fixture, [orderId]);
});

test("admin can sign in, find an order, and move it forward a status", async ({
  page,
}) => {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(adminEmail);
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page).toHaveURL(/\/admin\/dashboard$/);

  await page.goto("/admin/orders");
  await page.getByRole("link", { name: orderNumber }).click();
  await expect(page).toHaveURL(new RegExp(`/admin/orders/${orderId}$`));
  // "Mark as preparing" only renders for a CONFIRMED order (order-action-panel.tsx's
  // NEXT_STATUS map) — its presence here confirms the detail page loaded the
  // right order in the right status, waiting out the client-side nav race.
  const markPreparing = page.getByRole("button", { name: "Mark as preparing" });
  await expect(markPreparing).toBeVisible();

  await markPreparing.click();
  await expect(
    page.getByRole("button", { name: "Mark as ready for pickup" }),
  ).toBeVisible();

  const order = await db.order.findUniqueOrThrow({ where: { id: orderId } });
  expect(order.orderStatus).toBe("PREPARING");

  const history = await db.orderStatusHistory.findFirst({
    where: { orderId, toStatus: "PREPARING" },
  });
  expect(history).not.toBeNull();
});

test("an unauthenticated visitor is redirected away from the admin orders list", async ({
  page,
}) => {
  await page.context().clearCookies();
  await page.goto("/admin/orders");
  await expect(page).toHaveURL(/\/admin\/login$/);
});
