import { test, expect } from "@playwright/test";
import { db } from "@/lib/db";
import {
  cleanupFixture,
  createCheckoutFixture,
  type TestFixture,
} from "../integration/helpers";

/**
 * Build Spec Section 19.1: browse → cart → checkout, exercised in a real
 * browser against the real running app and database.
 *
 * No real Razorpay account exists in this environment (same constraint
 * documented for every milestone since M6 — see docs/ADDENDA.md) — so
 * `/api/checkout`'s call to Razorpay's real Orders API genuinely fails
 * here, the same way it would with any invalid credentials. Rather than
 * mock the gateway inside the app, this test exercises that real,
 * already-verified failure path end to end through the browser: the
 * order is created, the gateway call fails, the user sees a clear error,
 * and the reservation (stock + pickup slot) is released immediately. The
 * happy path (a successful payment) needs a real Razorpay test account —
 * see docs/TESTING.md for the manual steps to run once one exists.
 *
 * Pickup dates/slots are only discoverable through a location's
 * recurring `PickupSchedule` (src/services/pickup.service.ts upserts the
 * actual `PickupSlot` row on demand from it) — a bare ad-hoc `PickupSlot`
 * row, as the integration-test fixtures create for direct
 * `createOrder()` calls, never surfaces in this browser flow. So this
 * test only seeds its own product, and picks whichever already-schedule-backed
 * location/date/slot the real storefront UI offers, the same way a real
 * customer would.
 */
let fixture: TestFixture;
let productSlug: string;

test.beforeAll(async () => {
  fixture = await createCheckoutFixture({
    stockQuantity: 3,
    slotCapacity: 3,
    tag: "e2e-storefront",
  });
  const product = await db.product.findUniqueOrThrow({
    where: { id: fixture.productId },
  });
  productSlug = product.slug;
});

test.afterAll(async () => {
  await cleanupFixture(fixture, []);
});

test("guest can browse, add to cart, and reach checkout, which handles a real gateway failure gracefully and releases the reservation", async ({
  page,
}) => {
  await page.goto(`/products/${productSlug}`);
  await expect(
    page.getByRole("heading", { name: /Test Product e2e-storefront/i }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Add to Cart" }).click();
  // The URL updates as soon as router.push() fires, slightly ahead of the
  // new route's content streaming in — wait for the cart page's own
  // heading (not just the URL) before asserting on its content.
  await expect(page.getByRole("heading", { name: "Your Cart" })).toBeVisible();
  await expect(
    page.getByRole("link", { name: /Test Product e2e-storefront/i }),
  ).toBeVisible();

  await page.getByRole("link", { name: "Proceed to Checkout" }).click();
  await expect(page).toHaveURL(/\/checkout$/);

  await page.getByLabel("Name").fill("Playwright Tester");
  await page.getByLabel("Email").fill("playwright-tester@example.com");
  await page.getByLabel(/Phone/).fill("9876543210");
  await page.getByRole("button", { name: "Continue to Pickup" }).click();

  // Pick whichever real, schedule-backed location/date/slot the UI
  // actually offers — same as a real customer, not a synthetic fixture.
  // Each "<h2>Section</h2>" is immediately followed by a sibling <div>
  // holding that section's buttons (src/components/checkout/checkout-wizard.tsx).
  function buttonsAfterHeading(heading: string) {
    return page
      .getByRole("heading", { name: heading, exact: true, level: 2 })
      .locator("xpath=following-sibling::div[1]")
      .locator("button:not([disabled])"); // a slot at capacity renders disabled
  }

  const locationButtons = buttonsAfterHeading("Location");
  if (await locationButtons.count()) {
    await locationButtons.first().click();
  }

  const dateButtons = buttonsAfterHeading("Date");
  await expect(dateButtons.first()).toBeVisible({ timeout: 10_000 });
  await dateButtons.first().click();

  const slotButtons = buttonsAfterHeading("Time slot");
  await expect(slotButtons.first()).toBeVisible({ timeout: 10_000 });
  await slotButtons.first().click();

  await page.getByRole("button", { name: "Continue to Review" }).click();
  await page.getByRole("checkbox").check();

  const stockBefore = (
    await db.productVariant.findUniqueOrThrow({ where: { id: fixture.variantId } })
  ).stockQuantity;

  await page.getByRole("button", { name: /^Pay/ }).click();

  // The real, documented gateway-failure path (docs/ADDENDA.md, Milestone 6):
  // Razorpay genuinely rejects the placeholder credentials in this
  // environment, and the app surfaces a clear, non-crashing error.
  await expect(page.locator('p[role="alert"]')).toContainText(
    "We couldn't start the payment. Please try again.",
    { timeout: 15_000 },
  );

  const variant = await db.productVariant.findUniqueOrThrow({
    where: { id: fixture.variantId },
  });
  expect(variant.stockQuantity).toBe(stockBefore); // reservation released, not lost
});
