# Testing

## Automated tests

- `npm test` — unit tests (money/tax/slots/order-number formatting, Razorpay
  signature verification) plus Milestone 9's integration tests, all
  against the local PGlite harness (`scripts/dev-db.mjs`): concurrent
  checkout races (stock and pickup-slot overselling), webhook idempotency
  (same event id retried, and a second genuinely new delivery for an
  already-confirmed payment), reservation expiry release, refund-amount
  capping (partial vs. full), the admin role/capability 401/403 matrix
  over real HTTP, and guest order-access-token isolation. 51 tests, all
  passing. See `docs/ADDENDA.md`'s Milestone 9 entries for how each was
  verified for real (not just type-checked).
- `npm run test:e2e` — Playwright, against the real running dev server
  (`npm run dev` + the PGlite harness). Covers: browse → add to cart →
  checkout → the real Razorpay-gateway-failure path (see below) →
  reservation released; and admin login → orders list → order detail →
  status change, plus an unauthenticated-redirect check. Needs both
  `scripts/dev-db.mjs` and `npm run dev` already running (the config's
  `webServer.reuseExistingServer` picks up the running one; it only
  starts its own if neither is up).
- `npm run lint` / `npm run typecheck` / `npm run build` — must all pass
  before any milestone is considered done.

### Why the E2E checkout test doesn't mock Razorpay

Same constraint as every milestone since M6 (see below): no real
Razorpay account exists in this build environment, so `/api/checkout`'s
real call to Razorpay's Orders API genuinely fails with the placeholder
credentials. Milestones 6–8 deliberately never mocked or reimplemented
any Razorpay-facing code to work around this — they verified everything
downstream for real instead, and documented what still needs a real
account. Milestone 9's E2E test follows the same rule: it exercises the
real, already-verified gateway-failure path (order created, gateway call
fails, user sees a clear error, reservation released) through an actual
browser, rather than adding a mock payment provider to the app. The
happy path (a successful payment, confirmation email, order tracking
page) still needs a real Razorpay test account — see case 1 in the table
below for the manual steps once one exists.

## Payments (Section 14.7) — manual test cases

All of these need the owner's real Razorpay **test-mode** keys in `.env`
(`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`,
`NEXT_PUBLIC_RAZORPAY_KEY_ID`) — this repo ships only placeholder values,
so these cases are not yet runnable in this build environment. Razorpay's
test cards/UPI handles are documented at
https://razorpay.com/docs/payments/payments/test-card-upi-details/.

| #   | Scenario                        | Steps                                                                                                                                                                                                                      | Expected result                                                                                                                                                                                                                                                                                          |
| --- | ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Success                         | Add to cart → checkout → pay with a test card that always succeeds                                                                                                                                                         | Order status `CONFIRMED`, payment `SUCCESS`, pickup token generated, redirected to `/orders/[token]` showing the receipt link                                                                                                                                                                            |
| 2   | Failure                         | Checkout → pay with a test card that always fails                                                                                                                                                                          | Payment `FAILED`, order stays `PENDING_PAYMENT`, reservation still counts down, "Pay now" retry button works                                                                                                                                                                                             |
| 3   | Duplicate webhook               | Trigger a successful payment, then manually resend the same webhook event from the Razorpay dashboard (or replay the captured request)                                                                                     | Second delivery returns `200` immediately via the `PaymentWebhookEvent.eventId` unique check; no second `OrderStatusHistory` row, no duplicate email (once Milestone 7 wires email)                                                                                                                      |
| 4   | Delayed webhook                 | Pay successfully, but block/delay the webhook (e.g. temporarily point the Razorpay dashboard's webhook URL elsewhere) so the browser's own `/api/payments/verify` call confirms first; then let the delayed webhook arrive | Order already `CONFIRMED` by the browser call; the late webhook's `confirmPayment()` call hits the `already_confirmed` branch and changes nothing                                                                                                                                                        |
| 5   | Expired reservation, no payment | Checkout, then wait past `reservation_minutes` (15 by default) without paying, then view the order page or hit any pickup endpoint                                                                                         | `releaseExpiredReservations()` flips the order to `EXPIRED`, restores stock and slot capacity exactly once (verified already — see `docs/ADDENDA.md`'s Milestone 4/6 entries for the PGlite-based proof of this exact mechanism)                                                                         |
| 6   | Late payment, re-reservable     | Let a reservation expire, then complete payment for it while the same stock/slot are still available                                                                                                                       | `confirmPayment()`'s re-reserve path succeeds; order becomes `CONFIRMED` (`late_reconfirmed`)                                                                                                                                                                                                            |
| 7   | Late payment, not re-reservable | Let a reservation expire and let someone else take the last unit/slot, then complete payment for the original (now un-reservable) order                                                                                    | `confirmPayment()` returns `late_refund_required`; `processLateRefund()` calls the Razorpay Refund API automatically, creates a `Refund` row (`PENDING`), order stays `EXPIRED`                                                                                                                          |
| 8   | Refund (admin-initiated)        | Build in Milestone 7: admin cancels a `CONFIRMED` order and refunds it                                                                                                                                                     | `Refund` row `PENDING` → `PROCESSED` once `refund.processed` webhook arrives; `Payment.status` becomes `REFUNDED` or `PARTIALLY_REFUNDED`                                                                                                                                                                |
| 9   | Signature tampering             | Replay a captured `/api/payments/verify` request with one character of `razorpay_signature` changed                                                                                                                        | `400 INVALID_SIGNATURE`, no state change (covered by an automated unit test — see `tests/unit/razorpay-signature.test.ts`)                                                                                                                                                                               |
| 10  | Gateway unavailable at checkout | Point `RAZORPAY_KEY_SECRET` at an invalid value (or block network to `api.razorpay.com`) and attempt checkout                                                                                                              | **Verified in this build** without real credentials: Razorpay's live test API correctly rejects bad auth, `/api/checkout` catches the failure, calls `releaseOrderImmediately()`, and returns `502 GATEWAY_ERROR` — confirmed by direct inspection that stock and slot capacity were both left untouched |

## What's already verified in this build (no real Razorpay account needed)

- HMAC signature verification (`validatePaymentVerification`,
  `validateWebhookSignature`) against known inputs — automated, see
  `tests/unit/razorpay-signature.test.ts`.
- Gateway-failure handling releases the reservation immediately rather
  than waiting for the 15-minute window (case 10 above).
- The full cart → checkout → reservation → expiry-release cycle
  (Milestone 4's verification, still valid since the checkout transaction
  itself didn't change in Milestone 6 — only what happens after it).

## Go-live checklist (Section 14.7, 21.3)

- [ ] Owner has completed Razorpay KYC and account activation
- [ ] Razorpay payment capture set to **automatic**
- [ ] Webhook configured at `https://<domain>/api/webhooks/razorpay` with
      events: `payment.authorized`, `payment.captured`, `payment.failed`,
      `order.paid`, `refund.created`, `refund.processed`, `refund.failed`
- [ ] `RAZORPAY_WEBHOOK_SECRET` set from that webhook's secret
- [ ] Switch to live keys only after explicit owner approval (never done
      automatically by Claude Code, per Section 0 rule 7)
- [ ] One real, owner-authorised transaction completed and refunded before
      calling the site live (Section 19.2)
