# Website tour — what you've actually built

This is a plain-language walkthrough of the site, screenshot by
screenshot, in the order a real customer and a real staff member would
use it. Everything shown here is the real, working app running
locally — not a mockup. Screenshots live in `docs/screenshots/`.

## Part 1 — the customer side

### 1. Homepage

![Homepage](screenshots/01-home.png)

The hero banner, tagline, and "Shop by category" tiles are all editable
later through the admin panel (Banners & content). "Choco Brand" is a
placeholder name — change it once in Settings and it updates
everywhere on the site.

### 2. Shop — browsing the catalogue

![Shop page](screenshots/02-shop.png)

Every product shown here is real seeded data: 12 chocolates across 5
categories, with working filters (category, veg/non-veg), sorting
(newest, price, popularity), and a price-range filter. This is what a
customer sees after clicking "Shop" or "Shop Now."

### 3. Product page

![Product page](screenshots/03-product.png)

Price, live stock status ("In stock" / "Only N left" / "Out of
stock"), a quantity picker, and the full product detail (ingredients,
allergens, storage, shelf life) a customer needs before buying food.
The ingredients/allergens text shown is explicitly a placeholder —
`docs/OPEN_INPUTS.md` flags every spot where you must supply the real
wording before launch, since this is food-safety information nobody
should guess at.

### 4. Cart

![Cart](screenshots/04-cart.png)

Quantity can be adjusted or removed right here. The subtotal and total
are always calculated on the server, never trusted from the browser —
so a customer can't manipulate the price by editing the page.

### 5. Checkout — step 1 of 3 (Contact)

![Checkout contact step](screenshots/05-checkout-contact.png)

Checkout is a 3-step wizard: **Contact → Pickup → Review & Pay**. No
account or login needed — this is a pickup-only, guest-checkout store,
matching the original spec. Step 2 (not shown here) lets the customer
pick a real pickup location, date, and time slot, generated from the
pickup schedule you set in admin. Step 3 shows a final review and the
Razorpay payment button.

**What happens after "Pay":** the browser hands off to Razorpay's
payment widget. In this dev environment, that step genuinely fails
because there's no real Razorpay account connected yet (test keys are
placeholders) — that's expected, not a bug, and it's covered in
`docs/TESTING.md`. Once you create a real Razorpay account (test mode
first, see `docs/DEPLOYMENT.md`), this step completes normally.

### 6. Order confirmation (what the customer sees right after paying)

![Order status page](screenshots/06-order-status.png)

This page is also what a customer reaches again later by clicking the
link in their confirmation email — no login needed, just a private
link only they and you have. It shows:

- Order status ("Confirmed", later "Preparing", "Ready for pickup", "Collected")
- The exact pickup location, date, and time slot
- A **QR code** the customer shows at pickup — your staff scan it in
  the admin "Scan pickup" screen to mark the order collected in one
  tap, no typing required
- The full item list and total

### 7. Printable receipt

![Receipt](screenshots/07-order-receipt.png)

A clean, print-friendly receipt (the "Print / Save as PDF" button uses
the browser's own print dialog) — useful for a customer's records or
for your own bookkeeping.

## Part 2 — the admin (staff/owner) side

Reached at `/admin/login`. Three roles exist — **Staff**, **Manager**,
**Owner** — each sees only what their role is allowed to do (e.g. only
a Manager or Owner can refund an order or edit the catalogue; only the
Owner can manage other admin users or change core settings).

### 8. Dashboard

![Admin dashboard](screenshots/08-admin-dashboard.png)

The first thing staff see after logging in each day: today's order
count and revenue, how many orders need preparing vs. are ready for
pickup, low-stock warnings, overdue pickups, and a 7-day revenue chart.

### 9. Orders list

![Admin orders list](screenshots/09-admin-orders.png)

Every order, searchable by order number/name/email, filterable by
status. This is where staff work through the day's orders.

### 10. Order detail — managing one order

![Admin order detail](screenshots/10-admin-order-detail.png)

Clicking an order shows everything about it: one-click status
buttons ("Mark as preparing," then "Ready," then "Collected" — only
the next valid step is ever shown, so staff can't skip a stage by
mistake), a cancel-and-refund action, an internal notes field (visible
only to staff, never the customer), the full item/pricing breakdown,
pickup details, a complete status history with timestamps, and a log
of every email sent about this order.

## What this demo doesn't show (but is built and tested)

- A completed Razorpay payment (needs a real Razorpay account — see `docs/DEPLOYMENT.md`)
- The order confirmation **email** itself (needs a real Resend account + domain)
- Admin inventory adjustment, CSV product import/export, pickup schedule management, banners/content editing, reports/export, and user management — all built, all covered by the automated test suite (see `docs/TESTING.md`), just not re-screenshotted here since this tour is about the shape of the site, not every screen in it

## Where this data comes from

Everything in these screenshots is **demo data** from `prisma/seed.ts`
— the 12 chocolates, 5 categories, and the one sample order were
created for this tour, not placed by a real customer. Before a real
launch, you'll either keep this catalogue as a starting point and edit
it, or wipe it and add your own — `docs/DEPLOYMENT.md` explains the
`SEED_DEMO_PRODUCTS=false` option that skips the sample catalogue
entirely for a from-scratch launch.
