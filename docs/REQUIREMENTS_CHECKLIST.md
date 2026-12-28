# Requirements Checklist

Brand: **Choco Brand** (placeholder, see docs/OPEN_INPUTS.md) · Domain: **liken.store**
Market: India · Currency: INR · Fulfilment: pickup only, one location (default)

Every row = a required item, its milestone, and how it gets verified. Built
per the spec's locked [DEFAULT] decisions (Sections 1–21); Section 22 was
blank, so ★ defaults are used throughout and extras are deferred to M8 (see
docs/ADDENDA.md for the reasoning).

## M1 — Foundation

- [x] Next.js (App Router) + TypeScript strict + Tailwind + ESLint/Prettier/Husky — `npm run lint`, `npm run typecheck`
- [x] GitHub Actions CI: lint, type-check, test on every PR
- [x] Prisma wired for Supabase (pooled DATABASE_URL at runtime via `@prisma/adapter-pg`, direct DIRECT_URL for CLI/migrations in `prisma.config.ts`) — schema stub only, real connection pending a real Supabase project
- [x] Zod-validated env loading, fails fast on missing var
- [x] `/api/health` endpoint (DB connectivity, no secrets) — verified it starts clean and reports 503 "unreachable" against a fake DB, as designed
- Done when: app runs locally, CI passes, DB connection verified — **first two done; DB connection needs the owner's real Supabase project (Section 21.1) to fully verify**

## M2 — Data

- [x] Full Prisma schema (Section 7): all tables, enums, UUID PKs, createdAt/updatedAt, soft delete via deletedAt, FKs + indexes on FKs/slug/orderNumber/status/date fields
- [x] Money/tax helpers (`lib/money.ts`, `lib/tax.ts`) — integer paise only, GST-inclusive rounding — unit tested (24 tests passing, includes `lib/slots.ts` lead-time/booking-window/blackout logic too)
- [x] `prisma/seed.ts`: 1 OWNER (env/one-time, never hardcoded), 5 categories, 12 sample products w/ variants+images, 1 pickup location (Mon–Sat), default settings, content page stubs, 1 banner
- [x] Initial migration generated (`prisma migrate diff`, offline — no live Postgres available in this environment; see `docs/ADDENDA.md`)
- Done when: migrations apply to empty DB, seed runs, helper tests pass — **helper tests pass; migration apply + seed run are unverified until a real Supabase project exists (owner action, Section 21.1)**

## M3 — Storefront (read-only)

- [x] Theme tokens (Section 3.2 palette, Playfair Display + Inter, 12px radius) as CSS vars/Tailwind theme
- [x] Homepage sections in order (11.2): announcement bar, header, hero, categories, best sellers, featured, promo banner, about snippet, testimonials, Instagram tiles, pickup strip, footer — optional sections render empty-safe if no content
- [x] Catalogue: grid, category/price/dietary filters, sort (newest/price/popularity), search, URL-driven filter state, sold-out labels
- [x] Product page: gallery, variant selector, stock messaging, description/ingredients/allergens/storage/nutrition sections, related products, sticky mobile add-to-cart (Add to Cart is a disabled preview — cart itself is Milestone 4)
- [x] Content pages (About, Contact, Privacy, Terms, Refund, Cancellation) from `ContentPage`, Markdown sanitised (react-markdown renders to React elements, never raw HTML)
- [x] SEO: sitemap.xml, robots.txt, canonical/OG tags via per-page metadata, JSON-LD (LocalBusiness on every page, Product on product pages)
- [x] Loading/empty/error states, custom 404 (both a route-group one for in-app `notFound()` and a root one for totally unmatched URLs)
- Done when: real DB products render on responsive pages (360/768/1024/1280) — **verified**: stood up a real local Postgres-protocol database (PGlite via `scripts/dev-db.mjs`, see note below), applied the Milestone 2 migration, ran the seed script, then built and ran the app in production mode and confirmed by HTTP request: homepage/catalogue/product/category/search/policy pages all return 200 with real seeded content, filters and sort work, 404s render correctly, sitemap.xml/robots.txt serve real data, JSON-LD is present. Full WCAG/axe accessibility scan and responsive-breakpoint visual review are deferred to Milestone 9 per the spec's own test plan.

## M4 — Cart and checkout (no payment)

- [x] Cart: httpOnly `__Host-` cookie session, server-calculated totals (never trusts client-sent prices), 30-day persistence
- [x] Pickup: dates/slots APIs, lead time + booking window + blackout + capacity enforcement, slots upserted on demand
- [x] Checkout transaction (8.3): load+validate cart → reserve stock atomically (raw parameterised SQL) → validate+reserve slot atomically (raw parameterised SQL) → create Order (PENDING_PAYMENT) + snapshots → reservationExpiresAt = +15min (setting-driven) → InventoryMovement + OrderStatusHistory rows
- [x] Reservation expiry: lazy release at checkout/slot/stock queries + `/api/cron/release-expired` safety net (+ `vercel.json` cron config)
- [x] Checkout UI: 3-step wizard (contact/pickup/review), cart page with quantity/remove, minimal order-tracking page at `/orders/[token]` (full QR/email tracking UI is Milestone 7)
- Done when: customer reaches the pay step with stock/slot correctly reserved and released on expiry — **verified for real**: ran the full flow (add to cart → pickup dates/slots → checkout → order created) against the PGlite test DB, confirmed by direct DB inspection that stock decremented and the slot's bookedCount incremented atomically; then backdated the reservation and confirmed the lazy-release path correctly flipped the order to EXPIRED and restored both stock and slot capacity exactly once. Caught and fixed a real seed-data bug in the process (see `docs/ADDENDA.md`). True concurrent-race testing (two simultaneous checkouts for the last unit) needs a real multi-connection database and is Milestone 9 scope per Section 19.1, not retestable against this single-connection harness.

## M5 — Admin foundation

- [x] Admin auth: argon2id, account lockout (5 attempts/15min), DB-backed sessions (httpOnly/Secure/SameSite=Lax/__Host-), idle 12h/absolute 7d, TOTP 2FA mandatory for OWNER + 10 recovery codes
- [x] Roles OWNER/MANAGER/STAFF enforced via `requireCapability()` server-side on every admin route handler (Section 9.2 matrix) — a fast-path cookie-presence redirect also lives in `src/proxy.ts` (see note below)
- [x] Dashboard shell, sidebar nav (mobile-usable, role-filtered links), 7-day revenue chart, today's pickups/low-stock panels (global search by order#/phone deferred to Milestone 7 with full order management)
- [x] Products/variants/images CRUD, Cloudinary signed uploads (real integration, untestable end-to-end without the owner's real Cloudinary account — same treatment as Razorpay in M6), categories CRUD, inventory table + adjustment + history, CSV import (dry-run preview) + export
- Done when: owner manages catalogue without code; role checks tested (401/403) — **verified for real** against the local test DB: full login → TOTP 2FA enrolment (QR + 10 recovery codes) → TOTP login → recovery-code login (and confirmed single-use) → account lockout after 5 failed attempts (generic error throughout) → category create → product create → inventory adjust (required-reason and floor-at-zero both enforced) → CSV import dry-run (catches bad rows, e.g. unknown category) → CSV import commit (created a real product + 2 variants, confirmed correct in the database) → unauthenticated API calls correctly 401. **Two real bugs found and fixed by this verification, not by review**: (1) the inventory history endpoint was serializing the full `AdminUser` row, including `passwordHash` and the encrypted TOTP secret — fixed to select only `id`/`name`/`email`; (2) a `redirect()` deep in a Cache-Components-streamed admin page degrades to a client-side-only redirect once headers are already sent, so a plain HTTP request with no session cookie rendered nothing instead of a real 3xx — fixed with a cheap cookie-presence check in `src/proxy.ts` that redirects before rendering starts. See `docs/ADDENDA.md` for both and for the dashboard/CSV-export checks the test harness couldn't sustain through to completion.

## M6 — Payments

- [x] `PaymentProvider` interface + `RazorpayProvider` (createOrder/verifyPayment/verifyWebhook/refund)
- [x] `/api/checkout` → Razorpay order creation → Checkout → `/api/payments/verify` (HMAC, timing-safe, delegates to Razorpay's own SDK helpers)
- [x] Webhook: raw body read before parsing, HMAC verify, idempotent by `x-razorpay-event-id`, handles payment.authorized/captured/failed, order.paid, refund.processed/failed (payload shapes confirmed against Razorpay's own docs, not guessed)
- [x] Single `confirmPayment()` used by both verify and webhook, row-locked (`SELECT ... FOR UPDATE`), idempotent
- [x] Late-payment re-reserve-or-refund logic (8.5): re-reserve attempted first, automatic refund via the Refund API if that fails
- [x] Receipts: printable `/orders/[token]/receipt` (tax-invoice formatting when GST is enabled); email receipt is Milestone 7 (Resend isn't wired up yet)
- [x] Retry endpoint (`/api/payments/retry`) for a new payment attempt on a still-unexpired order; checkout wizard and the order tracking page both open real Razorpay Checkout and call `/api/payments/verify` on success
- Done when: test transactions create/confirm orders; all Section 14.4 scenarios pass — **this build environment has no real Razorpay account, so full test-mode transactions aren't runnable here** (same limitation as Cloudinary uploads in Milestone 5); every test case is documented in `docs/TESTING.md` for the owner/developer to run once real test keys exist. What _is_ verified without real keys: all 7 signature-verification unit tests pass against Razorpay's actual SDK code (not reimplemented), and — using fake credentials against Razorpay's real test API, which correctly rejects them — the "gateway unavailable" failure path was proven for real: checkout creates the order, Razorpay's API genuinely refuses the bad auth, and `releaseOrderImmediately()` correctly restores stock and slot capacity, confirmed by direct re-query. See `docs/ADDENDA.md` for the full account of what was and wasn't reachable.

## M7 — Orders, pickup, QR, email

- [x] Admin orders: list/filter (status/search/date), detail, status transitions (8.6 forward matrix only; CANCELLED routed through the dedicated cancel action so a refund is never skipped), cancel+refund (Razorpay Refund API, with a graceful-failure + `retryRefund()` recovery path — see `docs/ADDENDA.md`), notes, resend email, pickup slip (`/admin/orders/[id]/slip`)
- [x] Pickup settings admin: locations (create/update), weekly schedule rules (create/toggle/delete), blackout dates (create/delete), per-slot capacity overrides — all CRUD paths verified via HTTP
- [x] Pickup QR (15.2): re-derivable HMAC token (never persisted in plaintext), `/p/<token>` admin-gated landing page, scan page `/admin/scan` (camera via `BarcodeDetector` with manual order-number/link fallback), redeem transaction (once-only, rejects a second scan), reversal (any staff with `orders.updateStatus`, per the capability table — Section 15.3 doesn't restrict this to OWNER and the build follows the capability table over a stricter unstated assumption)
- [x] All email templates (16.1) via Resend/React Email — `ORDER_CONFIRMED`, `OWNER_NEW_ORDER`, `ORDER_PREPARING`/`ORDER_READY`/`ORDER_CANCELLED` (shared template), `REFUND`, `LATE_PAYMENT_REFUNDED`, `PAYMENT_ISSUE`, `LOW_STOCK`, contact-form notification — console-logged in dev (`EmailLog` row written either way), 3-attempt retry with backoff + `FAILED` status in production, admin "resend confirmation email" button
- [x] Order tracking page `/orders/[token]`: status, items, pickup details, QR code image, "add to calendar" `.ics` download, receipt link, WhatsApp button (site-wide floating button from Milestone 3, present here too)
- Done when: owner processes an order end-to-end, payment → collection — **verified for real** against the PGlite harness: a real HMAC-signed payment confirmation (same signing algorithm Razorpay's SDK uses, against the same test secret the app validates — see `docs/ADDENDA.md`'s Milestone 7 section for why the gateway's own `create order` call still can't be exercised without a real account) through to `CONFIRMED`, both confirmation emails logged `SENT`, admin moving the order `PREPARING → READY_FOR_PICKUP` (triggering the `ORDER_READY` email), scanning its real pickup QR token through `/api/admin/pickup/scan`, redeeming it to `COLLECTED`, and reversing the collection — all exercised over HTTP with an authenticated, TOTP-enrolled admin session, not just type-checked. Three real bugs were found and fixed this way (admin API field leak, a cancel+refund crash with no retry path, and a broken contact-form honeypot) — see `docs/ADDENDA.md`.

## M8 — Owner-selected extras

- [x] Reports/dashboard analytics + CSV export (13.9) — date-range summary (orders placed/paid/collected/cancelled, gross/refunded/net revenue, average order value), top-10 products by revenue, orders CSV export — _build regardless, required by Section 1.1_
- [x] Banners/content editor/announcement/testimonials/Instagram admin (13.8) — banner CRUD (hero/announcement/promo, scheduling window, active toggle), the 5 markdown content pages (about/terms/privacy/refund/cancellation), testimonials editor, Instagram tiles editor — _build regardless, required by Section 1.1_
- [ ] Product & website QR generator `/admin/qr` (15.1) — optional, not yet requested, left off
- [ ] QR redirect-link tracking (`/q/[code]`, QrLink table) — optional, not yet requested, left off
- [ ] GA4 analytics — optional, off by default, no measurement ID supplied, left off
- [ ] Extra payment methods (direct UPI, cash-at-pickup, Razorpay QR) — feature flags, OFF, left off
- [x] Settings page (business/compliance/ordering/pickup settings, email-notification toggles), Users & audit log viewer (create/role-change/deactivate/reset-password admin accounts with self-lockout + last-OWNER guards, searchable audit log) — _build regardless, required by Section 1.1_
- Done when: every item actually requested by the owner works and is tested; items not requested stay flagged off — **verified for real** against the PGlite harness over HTTP with an authenticated, TOTP-enrolled OWNER session (and a second STAFF session to confirm capability enforcement): settings read/write round-trip; admin user create/promote/self-edit-block/deactivate/reset-password, each audited; audit log list + search filter; banner create/list/deactivate/delete; content-page upsert + unknown-slug 404; testimonials and Instagram-tiles round-trip with URL validation rejecting a bad tile; report summary + top-products over real seeded order data; CSV export with correct `Content-Type` and header row; and all four OWNER/MANAGER-only capabilities used here (`settings.manage`, `users.manage`, `content.manage`, `reports.view`) returning 403 for a STAFF session. See `docs/ADDENDA.md` for a self-lockout design note and a Prisma Json-typing note.

## M9 — Hardening

- [x] Unit + integration tests (Section 19.1): money/tax/slots/order-number/Razorpay-signature unit tests, plus real concurrent checkout/slot-race tests, webhook idempotency (same event id, and a second genuinely-new delivery for an already-confirmed payment), reservation-expiry release, refund-amount capping (partial vs. full), admin role/capability 401/403 matrix over real HTTP, and guest order-access-token isolation — 51 tests, all passing against the PGlite harness. See `docs/ADDENDA.md`.
- [x] E2E tests (Playwright): browse → cart → checkout, including the real (not mocked) Razorpay-gateway-failure path and reservation release; admin login → orders list → order detail → status change; unauthenticated-redirect check. See `docs/TESTING.md` for why the payment gateway itself isn't mocked, and what still needs a real Razorpay account.
- [x] Security headers, HSTS, CSP, rate limits per Section 9.4
- [x] Security pass (XSS/CSRF/upload-limit checks beyond what's already enforced) + responsive/axe accessibility scan — reviewed JSON-LD escaping, markdown rendering (no raw-HTML injection), cron-endpoint auth, and the full CSRF sweep (every mutating route checks `isTrustedOrigin` except the HMAC-verified webhook, correctly); added per-IP rate limits on admin login/2FA-verify (defense-in-depth alongside the existing per-account lockout) and a client-side upload-size guard on product images. Ran `@axe-core/playwright` against 6 storefront + 2 admin pages and fixed every serious/critical violation found (contrast failures on 3 brand color tokens + a repo-wide caption-opacity pattern, and an unlabeled admin status filter) — 7 axe tests passing. See `docs/ADDENDA.md`.
- [x] Performance: LCP < 2.5s, CLS < 0.1, Lighthouse ≥ 90 (Perf/A11y/SEO) on home + product — ran Lighthouse (desktop preset) against a real production build. Home: Perf 100 / A11y 100 / BP 100 / SEO 100, LCP 0.3s, CLS 0. Product detail: Perf 98 / A11y 100 / BP 100 / SEO 100, LCP 0.5s, CLS 0.094. Found and fixed two real bugs this pass, not config workarounds — see `docs/ADDENDA.md`.
- Done when: all required tests pass, Lighthouse targets met — **met**: 51 unit/integration tests + 10 Playwright E2E tests passing, Lighthouse targets met on both pages.

## M10 — Deployment

Prep work completable without owner accounts is done — see
`docs/DEPLOYMENT.md` for the full step-by-step runbook. Verified the
codebase has no hardcoded domain anywhere (everything reads
`NEXT_PUBLIC_APP_URL`/env), added a `postinstall: prisma generate`
script (needed for Vercel's build to generate the Prisma client after
`npm install`), and added a `SEED_DEMO_PRODUCTS=false` flag to
`prisma/seed.ts` so a real launch seeds only the OWNER account plus
operational scaffolding (pickup location/schedule, settings,
legal-page stubs), not the sample chocolate catalogue. Everything
below this line needs the owner's real accounts/approval and hasn't
been done yet.

- [ ] Owner-owned accounts created (GitHub/Vercel/Supabase/Cloudinary/Razorpay/Resend/Upstash/registrar for liken.store)
- [ ] Production DB (Mumbai region), migrations deployed, one-time OWNER account script
- [ ] Vercel project (Mumbai function region if available), env vars in dashboard only, domain attached + HTTPS
- [ ] Cron for `/api/cron/release-expired`, Razorpay webhook configured + live keys (only after explicit owner approval), Resend domain DNS (SPF/DKIM/DMARC)
- [ ] Smoke test: browse → order → small real payment (owner-authorised) → emails → QR scan → refund
- [ ] Uptime + error monitoring + backups on; ADMIN_GUIDE.md handed over
- Done when: production verified, owner handover documented

## Never-violate rules (apply across all milestones)

- Server is sole authority on price/stock/tax/total (8.2) — client input never trusted
- Money as integer paise everywhere (no floats)
- Order status / payment status kept as separate fields, never merged
- Stock and pickup slots can never go negative or double-book (atomic conditional updates)
- No live payment keys / paid plans / production deploy without explicit owner approval
- No invented legal/tax/food-safety/privacy/refund wording — placeholders + admin warning only
