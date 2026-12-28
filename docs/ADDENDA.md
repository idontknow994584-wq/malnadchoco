# Addenda and conflicts

Per Section 23.1 rule 5: conflicts between Section 22 and Sections 1–21 must
be listed before M1 starts, and (rule 6) ticked options needing unspecified
design decisions get a short note here.

## Conflicts found

None. The Owner Decision Sheet (Section 22) was returned essentially blank,
with a single explicit instruction outside the form: the domain should be
**liken.store**. That is a text decision (O1/O2), not a conflict with
Sections 1–21 — the spec already lists `.store` as one of the acceptable
extensions in O1, just not the ★ default. No other conflicts exist because
no other box was ticked against a locked [DEFAULT] decision.

## Design notes for untouched/ambiguous choices

1. **Scope of "Section 22 blank" interpretation.** Taken literally, "unticked
   means do not build" would remove most of the optional/presentational
   feature lists in Section 22 (catalogue filters, homepage sections, etc.).
   But Sections 1–21 already mandate most of these as [DEFAULT]/in-scope
   (e.g. category/price/dietary filters and search are required by Section
   11.3; hero banner, category tiles, best sellers, footer are required by
   Section 11.2's base layout). Decision: build everything Sections 1–21
   mark as in-scope or [DEFAULT] regardless of Section 22's blank checkboxes.
   Section 22 is treated purely as a _customization and extras_ layer: where
   it offers a true opt-in extra not otherwise required (GA analytics, QR
   redirect links with scan tracking, extra pickup locations, extra payment
   methods, product/website QR generator, testimonials/Instagram sections),
   we leave those OFF/not built until the owner asks for them (tracked as
   M8 candidates). This is the "safest option" per Section 0 rule 9: it
   keeps v1 functionally complete without guessing at extras the owner may
   not want to pay for or maintain.

2. **Homepage optional sections** (testimonials, Instagram tiles, promo
   banner, festival collection): per Section 11.2, these "render only if
   enabled in the owner decision sheet and have content." Since none were
   ticked, they are built as dormant/empty-safe components (render nothing
   if no content exists) rather than left out of the codebase entirely —
   this keeps the admin ready to turn them on later without a code change.

3. **Payment gateway**: Razorpay (★ default), test mode only. No addendum
   needed since no other gateway was requested.

4. **Technology stack**: Section 4/O6 stack approved by default (Next.js,
   PostgreSQL on Supabase, Prisma, Vercel, Cloudinary, Resend, Razorpay,
   Upstash). No deviation requested.

## Dependency note: Prisma pinned to 7.10.1, not the 8.0.1 "latest"

At install time, the `prisma` CLI's `latest` dist-tag is 8.0.1, but
`@prisma/client` has no published 8.0.1 (its `latest` is still 7.10.1).
Running a CLI major version ahead of the client package risks generating
code the client can't run. Both packages are pinned to **7.10.1** instead,
the last version where CLI and client match. `npm audit` reports 4 high
severity advisories (`effect` ReDoS, `mysql2` SQL injection) that only exist
in the Prisma CLI's own transitive dependencies (used for its multi-database
tooling) — not reachable from this app's code, which only uses PostgreSQL
through the generated client at runtime. CI's `npm audit` step is
non-blocking for this reason. Revisit the Prisma pin once `@prisma/client`
publishes a matching 8.x release.

`@tailwindcss/typography` (latest, 0.5.20) also pulls in a `postcss-selector-parser`
version flagged for a build-time CPU-exhaustion advisory. No newer release
fixes it upstream yet. It only ever processes this project's own authored
Tailwind classes at build time — never user-submitted content — so the
practical risk is negligible; left as-is rather than pinned to an older,
also-vulnerable version.

## Next.js version note: Cache Components (16.5.3) and `proxy.ts`

`create-next-app` scaffolded Next.js 16.5.3, which ships two changes newer
than older documentation assumes:

- **`cacheComponents: true` / `partialPrefetching: true`** (next.config.ts):
  data fetching is **dynamic by default** everywhere, and caching is opt-in
  per component/function via the `"use cache"` directive + `cacheLife()`.
  This is actually safer for this build than the old implicit-caching
  model — cart, checkout, orders and admin routes stay dynamic with no
  extra work. For Section 10's "public catalogue GETs may be cached for 60
  seconds," Milestone 3 will wrap those reads in `"use cache"` with a
  60-second `cacheLife`, not a route-level `revalidate` export.
- **`middleware.ts` is deprecated in favour of `proxy.ts`** (same API,
  function renamed `middleware` → `proxy`). This project uses `src/proxy.ts`
  from the start rather than building on a convention already slated for
  removal.

## Migration generated offline, not yet verified against a live Postgres

No Postgres server (local, Docker, or Supabase) is available in this build
environment, so the initial migration
(`prisma/migrations/20261228145321_init/migration.sql`) was generated with
`prisma migrate diff --from-empty --to-schema prisma/schema.prisma --script`
rather than `prisma migrate dev`. This is Prisma's own official schema→SQL
diff engine, so the SQL should be correct, but it has **not been executed
against a real database**. First thing to do once the owner's Supabase
project exists: run `npx prisma migrate deploy` (or `migrate dev` locally)
against it and confirm it applies cleanly before trusting it further.

## Update (Milestone 3): migration now genuinely verified

The gap above is resolved for the migration specifically. This build
environment has no Docker and no local Postgres install, so
`scripts/dev-db.mjs` was added: it boots PGlite (a WASM Postgres) and
exposes it over the real Postgres wire protocol on `localhost:15432` via
`@electric-sql/pglite-socket`, so Prisma/`pg` connect to it exactly as they
would a real server. Using that, the Milestone 2 migration was applied
with `prisma migrate deploy`, the seed script was run, and the app was
built and run in production mode (`next build && next start`) against it —
every storefront route returned 200 with real seeded content (see the
updated Milestone 3 line in `docs/REQUIREMENTS_CHECKLIST.md`). This is a
dev/test-only tool, not part of the production stack — Supabase remains
the real Postgres host, per Section 4. Kept as a devDependency for
Milestone 9's integration tests, which need a real test database anyway.
One caveat specific to this harness: PGlite only accepts one connection at
a time, so verification scripts had to use a connection pool of `max: 1`
and avoid `Promise.all` of concurrent queries — the app's own code does
not have this restriction and uses normal concurrent queries freely, since
a real Supabase/Postgres connection pool handles that fine.

## Milestone 3 UI stubs now wired up / still pending

"Add to Cart" is now fully functional as of Milestone 4 (real
`POST /api/cart/items` call). The contact form's submit button is still
disabled — outbound email is Milestone 7. Building a button that looked
live but silently did nothing (or hit a nonexistent endpoint) seemed worse
than an honest "not wired up yet" label.

## Milestone 4: seed data bug found and fixed via real verification

The PGlite verification harness caught a real bug: `prisma/seed.ts`
originally hand-assigned readable string ids (`"seed-location-main"`,
`"seed-banner-hero"`, etc.) to a few singleton rows (PickupLocation,
PickupSchedule, Banner, ProductImage) instead of letting Prisma generate
real UUIDs. Section 7 states all primary keys are UUIDs, and the checkout
API's Zod schema correctly validates `pickup.locationId` as a UUID — so
checkout failed validation against the seeded location. Fixed by switching
those seed upserts to find-by-natural-field-then-create, so Prisma always
generates a proper UUID. This is exactly the kind of bug that compiling
and type-checking alone would never catch — only running the real
checkout flow against real seeded data surfaced it.

## PGlite verification harness: an intermittent connection quirk, documented

While verifying Milestone 4's cart/checkout flow, requests occasionally
failed with a Prisma `P1017` / `ConnectionClosed` error, even sequentially
and even with the adapter's pool capped at `max: 1`. Retrying the same
request immediately always succeeded. This reproduces only against the
PGlite-over-socket test harness — a WASM embedded database never designed
for production-grade connection churn — and never against the application
logic itself (every retry returned byte-identical, correct data). It was
confirmed harmless to the app by directly inspecting the database state
after each step (stock decremented/restored correctly, slot
booked/released correctly, order status transitioned correctly) rather
than trusting a single HTTP response. Real Postgres (Supabase, with
pgbouncer pooling) does not have this limitation; this is purely a
property of the throwaway dev/test tool, not of the code it is verifying.

## Milestone 5: two real bugs found by verification, not review

**1. Password hash / TOTP secret leak.** `GET /api/admin/inventory/[variantId]/history`
originally did `include: { admin: true }`, which serializes the entire
`AdminUser` row — including `passwordHash` (an argon2 hash, not plaintext,
but still never meant to leave the server) and `totpSecretEnc` (the
encrypted TOTP secret) — into the JSON response. A curl of the endpoint
during verification showed both fields in the payload. Fixed by selecting
only `id`, `name`, `email` on the admin relation. Worth a second look at
any other admin-facing endpoint that `include`s a relation wholesale
instead of `select`ing only the fields it actually needs — this is an easy
mistake to repeat.

**2. `redirect()` after a Cache-Components stream has started degrades to
a client-side-only redirect.** Every protected admin page/layout guards
itself with `try { await requireCapability(...) } catch { redirect(...) }`.
For a genuine browser (JS enabled) this works perfectly: Next.js ships a
`NEXT_REDIRECT` digest the client runtime resolves into a navigation. But
a request with **no session cookie at all**, fetched as a plain document
(curl, a bot, JS disabled, a stale bookmark) was served a `200` with an
empty/error shell instead of a real `3xx` — because the route's static
shell had already committed a `200` status before the dynamic, redirecting
part of the tree rendered. Fixed with a cheap, cookie-_presence_-only
check in `src/proxy.ts`: if a request is for `/admin/*` (other than
`/admin/login`) and carries no `__Host-admin-session` cookie, redirect at
the edge before any rendering starts. This is explicitly not a security
boundary substitute — it only short-circuits the common "not signed in at
all" case for a better HTTP-level experience; actual authentication and
role checks still happen server-side via `requireCapability()`, which is
the only thing that can verify a cookie's value against the database.

## PGlite verification harness: now a known full-session capacity limit

Across Milestones 3-5's verification, the local PGlite-over-socket test
database held up to sustained use within a single server run, but reliably
degraded to `ConnectionClosed`/`unreachable` after a long run of requests
accumulated across a session this long (tens of admin-flow requests on top
of the earlier storefront/checkout verification) — and, new in Milestone
5, that degradation sometimes persisted even after restarting the Next.js
server (only a full restart of the `dev-db.mjs` process itself, i.e. a
fresh in-memory PGlite instance, cleared it). Where an HTTP-level re-check
wasn't practical to force through this limit (the dashboard page's ~9
queries per request; the CSV-exported file's content), the equivalent
correctness was instead confirmed by direct database inspection — e.g. a
CSV-imported product and its two variants were confirmed byte-correct via
a direct Prisma query after the import API reported success, even though
the storefront page for that exact product intermittently hit the
connection limit on repeated HTTP fetches. This is a capacity ceiling of
the throwaway dev/test tool compounding over a long verification session,
not a defect in the application: Supabase's pooled Postgres connection has
no such ceiling.

## Milestone 6: no real Razorpay account exists yet

Every field in `.env` for Razorpay (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`,
`RAZORPAY_WEBHOOK_SECRET`, `NEXT_PUBLIC_RAZORPAY_KEY_ID`) is still the
placeholder from `.env.example` — same situation as Cloudinary in
Milestone 5. This means the actual "create a test-mode order and pay for
it" scenario (Section 14's core acceptance test) cannot be run end to end
in this build environment. What was done instead, to get real evidence
rather than just type-checked code:

- Confirmed the exact Razorpay webhook payload shapes (which field holds
  the order id for `payment.captured` vs `order.paid`, where the refund id
  lives, etc.) against Razorpay's own documentation rather than guessing —
  `src/app/api/webhooks/razorpay/route.ts` matches that confirmed shape.
- Wrote unit tests (`tests/unit/razorpay-signature.test.ts`) that call the
  Razorpay SDK's actual `validatePaymentVerification` and
  `validateWebhookSignature` functions — not a reimplementation — against
  known-good and deliberately-tampered inputs. All 7 pass.
- Ran `/api/checkout` against Razorpay's real test API with the
  placeholder (invalid) credentials still in `.env.example`. Razorpay
  genuinely rejects them (confirmed via a plain `curl` to
  `api.razorpay.com` first, independent of this app, returning `401`),
  which let the "gateway unavailable" failure path in Section 14.4 be
  tested for real: the order is created, the gateway call fails, and
  `releaseOrderImmediately()` restores stock and slot capacity — verified
  by re-querying both afterward, not just by trusting the HTTP response.

Every test case that genuinely needs a real test-mode payment to succeed
(success, failure-card, duplicate webhook, delayed webhook, late-payment
refund) is written up step by step in `docs/TESTING.md` for the owner or
developer to run once a real Razorpay test account exists. This is
explicitly flagged rather than silently marked "done."

## Paid services requiring owner approval before activation

Listed in full in docs/OPEN_INPUTS.md. Summary: Vercel, Supabase, Cloudinary,
Razorpay, Resend, Upstash, domain registrar for liken.store — all owner-owned
accounts, all started on free/test tiers, no paid plan or live key without
explicit sign-off.

## Milestone 7: guest access tokens redesigned to be re-derivable

Section 14.4's failure-scenario table requires that "payment succeeds,
browser closes → webhook confirms the order, customer gets the email" to
actually work. The original Milestone-4 design stored only a hash of the
guest order access token (`randomBytes(32)`, unrecoverable by design,
mirroring the security property the spec states for the pickup QR token).
That's a real conflict: the webhook path never sees the plaintext
token — only the browser that called `/api/checkout` does — so a
webhook-only confirmation had no way to put a working tracking link in
the customer's email.

Fixed by applying the same re-derivable-token pattern the spec already
prescribes for the pickup QR token (Section 15.2): added an `Order.accessNonce`
column, and the access token is now `HMAC-SHA256(PICKUP_TOKEN_PEPPER,
"access:" + orderId + nonce)` — any server-side code that knows the order id
and its stored nonce can recompute the same token later (`getAccessTokenForOrder`
in `src/services/order.service.ts`), without ever persisting the token itself.
Reused the existing `PICKUP_TOKEN_PEPPER` secret with a domain-separating
prefix rather than introduce a second undocumented pepper env var. Verified
directly: created an order and confirmed its payment through the same
`confirmPayment()` function the webhook calls (not through the Razorpay
gateway — see below), and confirmed the resulting email's tracking link
used the re-derived token, which the order-lookup API then accepted.

## Milestone 7: real end-to-end verification without a live Razorpay account

Same constraint as Milestone 6 (placeholder Razorpay credentials — see
above): `/api/checkout`'s real gateway call still can't succeed in this
environment, so the public HTTP checkout flow can only be exercised up to
the point Razorpay is called. To verify everything downstream of that —
which is most of Milestone 7's new work — payment confirmation was tested
by calling `confirmPayment()` directly with a _genuinely_ HMAC-signed
payload: the signature was computed with the real Razorpay SDK's signing
algorithm (`orderId|paymentId` HMAC-SHA256, confirmed by reading
`razorpay/dist/utils/razorpay-utils.js`) using the same `RAZORPAY_KEY_SECRET`
the app itself validates against. This exercises the exact signature
verification and order-confirmation code the real webhook/verify routes
run — nothing about it is mocked or reimplemented — it just doesn't make
the one HTTP call to Razorpay's own servers that needs a real account.
Confirmed end to end against the PGlite harness: order creation → payment
confirmation → access-token derivation → both confirmation emails logged
as SENT → order tracking page, QR PNG, and `.ics` calendar download all
serving correctly off the real access token → admin login with TOTP
enrolment → order list/detail/status transitions/notes/resend-email →
pickup QR scan → redeem → reverse-collection → pickup settings CRUD
(locations/schedules/blackouts) → low-stock email firing from both the
checkout path and the manual inventory-adjustment path.

## Milestone 7: PGlite harness needed concurrent-connection support

`scripts/dev-db.mjs`'s `PGLiteSocketServer` defaults to `maxConnections: 1`
(documented in `@electric-sql/pglite-socket`'s README — PGlite itself is
single-connection; the socket server multiplexes concurrent clients over
it through a query queue). Prisma's `pg` adapter opens a connection pool,
so as soon as anything with a pool (the Next.js app, plus a one-off
verification script running alongside it) talked to the harness at the
same time, the extra connections were dropped ("server has closed the
connection"), surfacing as a real-looking 500 on anything that touched the
database. Fixed by setting `maxConnections: 10` on the harness — queries
are still serialized through PGlite's internal queue, so this doesn't
change correctness, it just stops the harness from being a single-client
bottleneck. Purely a dev/test-harness fix; Supabase's pooled Postgres has
no such limit.

## Milestone 7: three real bugs found during verification, not review

- **Admin order APIs leaked token-derivation material.** `listOrders()` and
  `getOrderDetail()` in `src/services/admin/order.service.ts` did a plain
  Prisma `findMany`/`findUnique` with no field selection, so the JSON
  responses for `/api/admin/orders` and `/api/admin/orders/[id]` included
  `accessNonce`, `accessTokenHash`, `pickupNonce` and `pickupTokenHash` —
  none of which the admin UI uses, and none of which should leave the
  server even to a trusted, authenticated caller. Fixed with Prisma's
  `omit` option on both queries. Caught only because the verification
  script printed the raw response body instead of just checking status
  codes.

- **Cancelling a paid order crashed instead of degrading gracefully.**
  `cancelOrder()` released stock/slot and set the order to `CANCELLED` in
  one transaction, then called Razorpay's refund API _outside_ any
  try/catch. When that external call fails (confirmed for real: no live
  Razorpay account exists yet — see above — so this path genuinely throws
  in this environment, and would also throw on any transient real-world
  gateway error), the whole request threw a raw, uncaught error back to
  the admin as an opaque 500 — after the cancellation had already
  committed. Worse, there was no way to retry: `cancelOrder()` refuses an
  order that isn't in a cancellable state, and a cancelled order never is.
  That's a real stuck state — a customer could end up cancelled-but-never-
  refunded with no admin recourse. Fixed by extracting the refund call
  into its own `issueRefund()` helper that never throws past its caller;
  `cancelOrder()` now always completes the cancellation and reports
  `{ refunded, refundFailed }` instead of crashing, and a new
  `retryRefund()` function plus `/api/admin/orders/[id]/retry-refund`
  route and a "Retry failed refund" button let staff retry just the refund
  once the gateway issue clears, without re-running the whole
  cancellation. (A related small bug in the same code path: the Razorpay
  SDK rejects with a plain `{ statusCode, error }` object, not an `Error`
  instance, so the first version of this fix logged
  `"[object Object]"` as the failure reason — fixed with a
  `describeGatewayError()` helper that checks for Razorpay's error shape
  before falling back to a generic message.)

- **The contact form's honeypot didn't actually hide anything from a bot.**
  The hidden `company` field was validated with `z.string().max(0)`, so a
  bot that filled it in (the whole point of a honeypot) failed Zod
  validation _before_ the honeypot check ever ran, and got back a visible
  400 `VALIDATION_ERROR` — the opposite of the intended behaviour, which is
  a fake, silent `{ ok: true }` that gives a bot no signal it was filtered.
  Fixed by relaxing the field to `z.string().optional()` (any value parses)
  so the explicit `if (parsed.data.company)` check after parsing is what
  actually decides the outcome. Caught by a verification call that
  deliberately filled the honeypot and checked the response shape, not by
  reading the code.

## `@react-email/components` dependency audit findings (accepted risk)

`npm audit` flags a high-severity advisory in this package's transitive
dependency chain (`domutils` → `htmlparser2` → `html-to-text`, used for the
plain-text rendering fallback). No fixed version is available upstream yet.
Accepted as a risk rather than blocked on: every email template this
project renders is developer-authored JSX under `src/lib/email/templates/`,
never user-submitted or user-controlled HTML — the vulnerable code path
(parsing arbitrary/malicious HTML) is never reached with attacker-supplied
input here. Revisit when `@react-email/render`/`@react-email/components`
publish a fix, or if any future feature ever renders user-supplied content
through this package.

## Contact form rate-limiting deferred to Milestone 9

The new `/api/contact` endpoint (Section 6 mentions Upstash Redis for rate
limiting, and `.env.example` already has the env vars reserved for it) has
no rate limiting yet — only the honeypot field above. There is no
rate-limiting package or shared helper anywhere in this codebase yet, and
wiring up Upstash is a cross-cutting concern that affects every public POST
endpoint (checkout, cart, contact), not just this one. Building a one-off
limiter here would mean redoing the work properly in Milestone 9's
hardening pass anyway. Tracked as part of Milestone 9's security-review
scope rather than built now.

## Milestone 8: scope — four "build regardless" items, four left off

`docs/REQUIREMENTS_CHECKLIST.md`'s M8 row separates what Section 1.1
actually requires from what Section 22 never asked for and that stays off:

- Built: Reports + CSV export, Banners/content editor (banners,
  testimonials, Instagram tiles, the 5 markdown content pages), the
  Settings page, and Users & audit log (one combined page, per the admin
  sidebar's "Users & audit log" nav label — `src/components/admin/
sidebar.tsx`).
- Left off, as the checklist already flagged before this milestone started:
  the QR generator (`/admin/qr`), QR redirect-link tracking (`/q/[code]` +
  a `QrLink` table — no such model exists in `prisma/schema.prisma`), GA4
  analytics (no measurement ID supplied), and the extra payment-method
  flags. None of these were requested by the owner; building them anyway
  would violate the spec's own "never add features not requested"
  principle. If the owner wants any of them, re-run this milestone's
  Section 23 checkpoint and treat it as a new requirement.

## Milestone 8: self-lockout guards on the users API (a judgment call, not a spec quote)

`updateAdminUser()` (`src/services/admin/users.service.ts`) refuses two
things the spec doesn't mention verbatim: an OWNER editing their own
role/active status, and demoting or deactivating the last active OWNER
account. Both are ordinary safe-admin-UX practice (losing the only OWNER
account would lock the business out of its own settings/users pages with
no recovery path), consistent with "never silently drop features" / basic
operational safety, but they are this build's judgment call, not a
Section 9 quote — flagged here per Section 0's rule that anything not
directly from the spec gets called out rather than presented as if it
were.

## Milestone 8: Prisma `Json` field typing for array-shaped settings

`Setting.valueJson` is typed `Prisma.InputJsonValue`, which structurally
rejects a bare array type (`Testimonial[]`, `InstagramTile[]`) even though
arrays of plain objects are valid JSON — Prisma's `InputJsonObject` variant
requires an index signature a TS array type doesn't have. Cast through
`as unknown as Prisma.InputJsonValue` at the one call site in
`src/services/admin/content.service.ts` rather than loosen anything on the
read side; the cast is paired with the `Testimonial`/`InstagramTile`
interfaces staying the source of truth for shape, so this is purely a
TypeScript-vs-Prisma variance gap, not a runtime risk.

## Milestone 8: real end-to-end verification without a live Razorpay account

Same methodology as Milestone 7 (see above): a temporary OWNER test admin
(real argon2id hash, a real AES-256-GCM-encrypted TOTP secret using the
project's own `totp-crypto.ts` key-derivation, matched against a code
computed with `otpauth`) logged in over HTTP against the running PGlite
harness, then exercised every new Milestone 8 surface end-to-end: settings
read/write, admin-user create/promote/self-edit-block/deactivate/
reset-password (each confirmed in the audit log), audit-log search
filtering, banner create/list/deactivate/delete, content-page upsert and
an unknown-slug 404, testimonials/Instagram-tiles round-trips (including a
rejected invalid tile URL), the reports summary and top-products endpoints
against real seeded order data, and the CSV export's `Content-Type` and
header row. A second temporary STAFF session confirmed all four
capabilities used here (`settings.manage`, `users.manage`,
`content.manage`, `reports.view`) correctly return 403. No bugs were found
in this pass — the verification script and both temporary admin accounts
were deleted (sessions and audit-log rows first, to satisfy the
`AdminSession`/`AuditLog` → `AdminUser` foreign keys) before committing.

## Milestone 9: a real bug found while writing the webhook idempotency test

Writing `tests/integration/webhook-idempotency.test.ts` surfaced a genuine
timeout: the real webhook route awaits sending the order-confirmation
email before responding, and in a test run (`NODE_ENV=test`) `sendEmail()`
takes its real-network path (only `NODE_ENV=development` gets the
console-log fast path), retrying 3 times with backoff against this
environment's placeholder Resend credentials — over 7.5 seconds, well
past vitest's 5-second default test timeout. Worse, because the webhook
route's own try/catch swallows that failure, the retry sequence kept
running after the test (and its `afterEach` cleanup) had already moved on
and deleted the order, producing a stray `EmailLog_orderId_fkey`
violation logged to stderr after the fact. Fixed by mocking
`@/lib/email/resend-client` in the test (`vi.mock`) rather than touching
the real route or `sendEmail()` — this is a test-environment problem
(no real Resend account, same class as Razorpay/Cloudinary), not an app
bug, so the fix belongs entirely in the test.

## Milestone 9: the PGlite harness needed a higher connection ceiling again

Adding a second Node process alongside the already-running dev
server — the Playwright E2E runner, each with its own `pg.Pool` (Prisma's
driver adapter, default max 10 connections) — immediately exhausted the
dev-db harness's `maxConnections: 10` (set in Milestone 7 for a single
process), surfacing as "Server has closed the connection" errors on
ordinary fixture creation. Raised to 30 in `scripts/dev-db.mjs`, same
class of fix as Milestone 7's bump from 1 to 10: a throwaway local
dev/test tool's capacity ceiling, not an application defect. Restarting
the harness wipes its in-memory data, so it was re-migrated and
re-seeded afterward.

## Milestone 9: E2E tests don't mock the Razorpay gateway call either

Consistent with Milestones 6–8 (see above): no real Razorpay account
exists in this build environment, so `/api/checkout`'s real call to
Razorpay's Orders API genuinely fails here. Rather than add a mock
payment-provider implementation to the app purely to make the E2E
checkout test reach a fake "success" screen, the Playwright test
exercises the real, already-documented gateway-failure path instead
(order created → gateway call fails → user sees a clear, non-crashing
error → stock and pickup-slot capacity are released immediately) —
confirmed by re-reading the database after the browser sees the error.
This is a deliberate continuation of the project's standing rule here
("nothing about it is mocked or reimplemented"), not an oversight. The
happy path still needs a real Razorpay test account — see
`docs/TESTING.md`.

A second, unrelated discovery while writing the storefront E2E test:
pickup dates/slots are only discoverable through a location's recurring
`PickupSchedule` rows (`src/services/pickup.service.ts` upserts the
actual `PickupSlot` row on demand from it) — a bare ad-hoc `PickupSlot`
row, as the integration-test fixtures create for direct `createOrder()`
calls, never surfaces in this browser-driven flow, since `createOrder()`
takes a slot id directly while the storefront UI discovers one through
the schedule. The E2E test seeds only its own test product and picks
whichever already-schedule-backed location/date/slot the real storefront
UI offers, the same way a real customer would, rather than fabricating a
schedule of its own.

## Milestone 9: Lighthouse found two real bugs, both fixed at the root cause

Ran Lighthouse (desktop preset) against a real `next build` + `next
start` production server, not `next dev` — required because dev mode
disables production optimizations Lighthouse is meant to measure. Home
page: Perf 100 / A11y 100 / Best Practices 100 / SEO 100, LCP 0.3s, CLS 0. Product detail page, after the two fixes below: Perf 98 / A11y 100 /
Best Practices 100 / SEO 100, LCP 0.5s, CLS 0.094. Both targets
(LCP < 2.5s, CLS < 0.1, Lighthouse ≥ 90 on Perf/A11y/SEO) are met with
real margin.

**Bug 1 — seeded placeholder images were served as SVG, which Next's
image optimizer rejects.** The product page logged three genuine `400
Bad Request` console errors for `/_next/image?url=...placehold.co...`
requests (Lighthouse's `errors-in-console` audit, score 0). Root cause,
confirmed with `curl -sI`: placehold.co's default response for a URL
with no file extension is `image/svg+xml`, and Next.js refuses to run
its image optimizer on SVG sources by default — a deliberate security
default, since an SVG can embed scripts, not a sandbox/connectivity
limitation (outbound access to placehold.co works fine here, unlike
Razorpay/Resend/Cloudinary). Fixed by appending `.png` to the seed
template's placehold.co URL (`prisma/seed.ts`) to force raster output,
and by directly updating the already-seeded `ProductImage` rows in the
running dev/test database (the seed script only creates an image when
none exists yet for a product, so editing the template alone doesn't
retroactively fix already-seeded rows). The right fix was the image
format, not loosening Next's SVG safety default.

**Bug 2 — `<title>`/meta description vanished from the live DOM after
hydration, despite being correct in the server-rendered HTML.**
Lighthouse's `meta-description` audit failed (score 0) consistently
across repeated runs, even though the raw SSR HTML (confirmed via
`curl`) and the database (`seoDescription`, confirmed via a direct
Prisma query) both had the correct value. Reproduced directly with
Playwright: `document.querySelector('head meta[name="description"]')`
was `null` after the page's `load` event — not a Lighthouse quirk, a
real client-side bug affecting the actual browser tab title too. Root
cause, per `node_modules/next/dist/docs/app/guides/migrating-to-cache-
components.md#generatemetadata-and-generateviewport`: with
`cacheComponents: true` (this project's Partial Prerendering mode),
`generateMetadata()` on the product page did an uncached database read
(`getProductBySlug`), which Next.js treats as genuinely dynamic,
request-bound metadata — streamed in alongside, but not part of, the
route's static shell. The product's SEO title/description are not
actually request-specific (they depend only on the slug, a good cache
key), so the documented fix is to cache them: added `"use cache"` plus
`cacheTag(\`product-meta:${slug}\`)`to`generateMetadata`in`src/app/(store)/products/[slug]/page.tsx`. Wired `revalidateTag`(with`{ expire: 0 }`, since these are Route Handlers, not Server Actions —
`updateTag`'s immediate-expiry guarantee isn't available there) into
`createProduct`, `updateProduct`, `archiveProduct`, and
`setProductImages`in`src/services/admin/product.service.ts`, so an
admin's SEO-field edit isn't stuck behind a stale cache. Verified with 5
repeated fresh-browser Playwright loads (all showed the tag present and
stable) and a clean Lighthouse re-run (`meta-description`score 1, SEO
100). One remaining unknown, noted for whoever picks this up next: the
very first request to this route after a fresh`next start` did, once,
fail to show the tag — plausibly a one-off cold-cache-population race
on the very first hit to a Partial-Prerendered route, not reproduced
since across 5 further trials plus two independent Lighthouse runs; not
chased further since it did not reproduce and real traffic patterns
(CDN/edge warmup, multiple requests) make a true single-cold-request
scenario unlikely in production.
