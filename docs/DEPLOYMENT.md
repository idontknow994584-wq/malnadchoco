# Deployment — liken.store (Milestone 10)

This is the step-by-step runbook for taking this app from "runs on my
machine" to live at `https://liken.store`. Every step here needs an
owner-held account or an explicit owner decision — none of it can be
done by an agent on your behalf. Work through it roughly in order;
domain/DNS steps are first because propagation can take a few hours.

No live Razorpay key, no paid-plan activation, and no production deploy
happens without your explicit go-ahead at the relevant step below
(Build Spec's never-violate rule — see `docs/REQUIREMENTS_CHECKLIST.md`).

## 1. Domain

Register `liken.store` (if not already done) at a registrar that
supports the `.store` TLD — Namecheap, Porkbun, and GoDaddy all do, as
does Vercel's own domain registration (simplest if you're already using
Vercel for hosting: one less place to manage DNS).

## 2. Accounts to create

| Service                              | What it's for            | Notes                                                                                                                                                                                                                                        |
| ------------------------------------ | ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Vercel](https://vercel.com)         | Hosting, cron, env vars  | Free (Hobby) tier works for a daily cron                                                                                                                                                                                                     |
| [Supabase](https://supabase.com)     | Production Postgres      | Pick the **Mumbai (ap-south-1)** region                                                                                                                                                                                                      |
| [Cloudinary](https://cloudinary.com) | Product image hosting    | Free tier is plenty to start                                                                                                                                                                                                                 |
| [Razorpay](https://razorpay.com)     | Payments                 | Start in **test mode** — live keys are a separate, later step requiring your explicit approval                                                                                                                                               |
| [Resend](https://resend.com)         | Transactional email      | Needs domain verification (step 5) before `orders@liken.store` can send                                                                                                                                                                      |
| [Upstash](https://upstash.com)       | Redis, for rate limiting | **Effectively required**, not optional: the app's rate limiter falls back to in-memory without it, which doesn't work correctly across Vercel's serverless function instances (each invocation can be a fresh process with no shared memory) |

## 3. Connect the repo to Vercel

1. In Vercel: **Add New → Project**, import `idontknow994584-wq/malnadchoco` from GitHub.
2. Framework preset: Next.js (auto-detected).
3. Don't deploy yet — set env vars first (next step), or the first build will fail on missing env vars (`src/lib/env.ts` validates them all at startup and fails fast with a clear list of what's missing).

## 4. Environment variables (Vercel dashboard only — never commit these)

Copy every key from `.env.example` into Vercel's Project Settings →
Environment Variables, filled in with real values:

```
DATABASE_URL            # Supabase pooled connection (keep ?pgbouncer=true)
DIRECT_URL              # Supabase direct connection (for prisma migrate)
NEXT_PUBLIC_APP_URL     # https://liken.store
AUTH_SECRET             # generate: openssl rand -base64 32
TOTP_ENCRYPTION_KEY     # generate: openssl rand -base64 32
PICKUP_TOKEN_PEPPER     # generate: openssl rand -base64 32
RAZORPAY_KEY_ID             # test-mode key to start (rzp_test_...)
NEXT_PUBLIC_RAZORPAY_KEY_ID # same value, public-safe (needed client-side for Checkout.js)
RAZORPAY_KEY_SECRET
RAZORPAY_WEBHOOK_SECRET     # from step 7
CLOUDINARY_CLOUD_NAME
CLOUDINARY_API_KEY
CLOUDINARY_API_SECRET
RESEND_API_KEY
EMAIL_FROM              # orders@liken.store (verified in step 5)
OWNER_NOTIFY_EMAIL      # your real inbox, for order/error notifications
UPSTASH_REDIS_REST_URL
UPSTASH_REDIS_REST_TOKEN
CRON_SECRET             # generate: openssl rand -base64 32
SEED_OWNER_EMAIL        # your real admin login — see step 8
SEED_OWNER_PASSWORD     # a real password you choose, or omit to get a one-time generated one printed to the console
SEED_DEMO_PRODUCTS      # set to "false" — skip the sample chocolate catalogue; seed only your OWNER account + the operational scaffolding (pickup location/schedule, settings, legal-page stubs)
```

`SENTRY_DSN` and `NEXT_PUBLIC_GA_ID` are optional — leave blank until/unless you set those up.

## 5. Attach the domain

1. Vercel project → **Settings → Domains** → add `liken.store` (and `www.liken.store` if you want it to redirect).
2. Vercel shows the DNS records to add (usually an `A` record to `76.76.21.21` and a `CNAME` for `www`). Add them at your registrar's DNS settings.
3. Vercel auto-issues an HTTPS certificate once DNS propagates (can take anywhere from minutes to a few hours).

## 6. Resend domain verification

1. Resend dashboard → **Domains** → add `liken.store`.
2. Add the SPF, DKIM, and DMARC TXT records it gives you to the same DNS zone as step 5.
3. Wait for Resend to show the domain as verified — `orders@liken.store` won't actually send mail until this completes.

## 7. Razorpay webhook

1. Razorpay dashboard (test mode) → **Settings → Webhooks** → add `https://liken.store/api/webhooks/razorpay`.
2. Subscribe to these event types, which is exactly what `src/app/api/webhooks/razorpay/route.ts` handles: `payment.authorized`, `payment.captured`, `order.paid`, `payment.failed`, `refund.processed`, `refund.failed`.
3. Copy the webhook secret it generates into `RAZORPAY_WEBHOOK_SECRET`.

## 8. First deploy, then one-time DB setup

1. Deploy (push to `main`, or trigger a deploy in Vercel).
2. Once live, run against the **production** database (from your own machine, with `DATABASE_URL`/`DIRECT_URL` pointed at Supabase, or via Vercel's CLI):
   ```
   npx prisma migrate deploy
   SEED_DEMO_PRODUCTS=false SEED_OWNER_EMAIL=you@yourdomain.com npm run db:seed
   ```
3. If you didn't set `SEED_OWNER_PASSWORD`, the seed script prints a one-time generated password to the console — copy it immediately, it's shown only once, and change it after your first login.
4. Log in at `https://liken.store/admin/login` with that account. As OWNER, you'll be forced to enrol TOTP (2FA) on first login — per `src/services/auth.service.ts`, this is mandatory for the OWNER role.
5. Add your real pickup location address, schedule, categories, and products through the admin panel — the seed script deliberately leaves these as either empty or clearly placeholder-flagged (e.g. the pickup address is seeded as `"Address to be confirmed by the owner — see docs/OPEN_INPUTS.md"`) when `SEED_DEMO_PRODUCTS=false`.
6. Fill in the real legal page text (Privacy Policy, Terms, Refund Policy, Cancellation Policy, About) via admin content management — these are seeded as explicit placeholders per `docs/OPEN_INPUTS.md` and must never be left as-is for a real launch.

## 9. Cron

`vercel.json` already has `/api/cron/release-expired` wired to run daily — no action needed beyond deploying; Vercel's Hobby plan supports daily-or-coarser cron schedules.

## 10. Smoke test (test mode first)

Before touching live payment keys: browse the real site → add to cart →
complete checkout with a Razorpay **test** card → confirm the order
email arrives (via Resend) → confirm the QR code scans correctly in
admin → confirm pickup-status updates work → test a refund.

## 11. Going live (requires your explicit approval)

Only after the smoke test passes end-to-end in test mode:

1. Switch Razorpay to live mode, generate live keys, and swap
   `RAZORPAY_KEY_ID` / `NEXT_PUBLIC_RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET`
   / `RAZORPAY_WEBHOOK_SECRET` to the live values in Vercel.
2. Re-run the Razorpay webhook setup (step 7) against live mode — test
   and live mode have separate webhook configs.
3. Do one small real payment end-to-end (your own card, smallest real
   amount) to confirm live mode actually works before announcing launch.

## 12. Monitoring and handover

- Set up uptime monitoring (e.g. a free UptimeRobot check against `https://liken.store/api/health`).
- Set up `SENTRY_DSN` if you want error tracking (optional, not required to launch).
- Confirm Supabase's automatic backups are enabled (on by default on paid tiers; check retention on the free tier).
- `docs/ADMIN_GUIDE.md` (day-to-day admin usage) still needs writing — flagged as outstanding Milestone 10 work.
