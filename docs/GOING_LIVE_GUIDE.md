# Going live — a plain-English guide to buying liken.store and hosting it

This explains, in order, everything you need to do to turn the app you
saw in `docs/WEBSITE_TOUR.md` into a real website at `liken.store`
that real customers can use. It's written assuming you haven't done
this before. For the condensed technical checklist (once you're
comfortable with the concepts here), see `docs/DEPLOYMENT.md`.

**Nothing here costs money to read or plan.** You'll only start
spending when you actually register the domain and, much later,
switch real payments on — and that last step needs your explicit okay
before it happens.

## The big picture

A website needs three separate things, from three separate companies,
working together:

1. **A domain name** (`liken.store`) — this is just a name you rent,
   year to year, from a "registrar." It doesn't host anything by
   itself; think of it as renting a phone number before you have a
   phone.
2. **Hosting** — a company that actually runs your website's code and
   serves it to visitors. We're using **Vercel**, built specifically
   for the kind of app this is (Next.js).
3. **A database** — where your products, orders, and customers are
   stored permanently. We're using **Supabase** (a hosted Postgres
   database).

On top of those three, there are a handful of smaller specialist
services the app talks to: **Cloudinary** (product photos),
**Razorpay** (payments), **Resend** (order emails), and **Upstash**
(a small piece of infrastructure that stops one person from hammering
your login page with password guesses — more on that below).

You'll create an account with each of these. All of them have a free
tier that's more than enough to start.

## Step 1 — Buy the domain

Go to a domain registrar — **Namecheap**, **Porkbun**, or **GoDaddy**
all work and support `.store` domains. (You can also buy it directly
through Vercel later in this process, which saves a step, but buying
it separately first is fine too and is what most people do.)

1. Search for `liken.store`.
2. Buy it — typically $20-$40/year for a `.store` domain (prices vary
   by registrar; `.store` domains often have a cheaper first-year promo
   price that renews higher, so check the renewal price before buying).
3. That's it for now. You'll come back to this account in Step 5 to
   point the domain at your website.

## Step 2 — Create the hosting and database accounts

Go to each of these sites and sign up (free tier, no credit card
needed to start for most of them):

- **[vercel.com](https://vercel.com)** — sign up with your GitHub
  account (the one already connected to this project's code). This
  is where your website actually runs.
- **[supabase.com](https://supabase.com)** — create a new project.
  When it asks for a region, pick **Mumbai (ap-south-1)** — it keeps
  the database physically close to your customers and admin staff,
  which makes the site feel faster.
- **[cloudinary.com](https://cloudinary.com)** — this stores your
  product photos. Free tier is plenty for a store this size.
- **[razorpay.com](https://razorpay.com)** — India's payment gateway.
  Sign up, but **stay in "test mode"** for now — a toggle in their
  dashboard. Test mode lets you try the whole payment flow with fake
  card numbers before any real money is involved. Going to "live mode"
  is a deliberate, later step (Step 7).
- **[resend.com](https://resend.com)** — sends your order-confirmation
  emails. Free tier covers a few thousand emails a month.
- **[upstash.com](https://upstash.com)** — create a free Redis
  database. This isn't customer-facing; it's a small safety mechanism
  (explained below).

### Why Upstash, specifically?

Your admin login page is protected against someone trying to guess
passwords by brute force — it locks out an IP address that fails too
many times in a row. On a normal server, that "memory" of failed
attempts lives in the server's own RAM. But Vercel runs your site on
_serverless functions_ — meaning there isn't one server that stays on;
instead, requests can land on fresh, disposable instances that don't
remember anything from the last request. Without Upstash, that
brute-force protection would quietly stop working once you're live.
Upstash is just a tiny, shared memory that all those disposable
instances can check in with — cheap (free, at this scale) and simple
to set up (one project, two values to copy).

## Step 3 — Connect your code to Vercel

1. In Vercel, click **Add New → Project**.
2. Choose **Import Git Repository**, and pick
   `idontknow994584-wq/malnadchoco` (the GitHub repo this whole project
   lives in).
3. Vercel will auto-detect it's a Next.js app. **Don't click Deploy
   yet** — go to the next step first, or the first build will fail
   (the app deliberately refuses to start with missing configuration,
   rather than silently running broken — that's a safety feature, not
   a bug).

## Step 4 — Fill in the configuration (environment variables)

"Environment variables" are just settings — API keys, secrets, the
site's own address — that the app reads when it starts, instead of
having them typed directly into the code (where anyone who can see the
code could also see your secret keys). In Vercel, go to **Project
Settings → Environment Variables** and add each one listed in
`.env.example` in this repository, with real values:

- From **Supabase**: your database connection strings (`DATABASE_URL`,
  `DIRECT_URL`) — found in Supabase's own Settings → Database page.
- `NEXT_PUBLIC_APP_URL` → `https://liken.store`
- Three random secret strings (`AUTH_SECRET`, `TOTP_ENCRYPTION_KEY`,
  `PICKUP_TOKEN_PEPPER`) — these just need to be long and random, used
  to keep sessions and QR codes secure. If you have a terminal handy,
  `openssl rand -base64 32` generates one; otherwise any password
  generator set to 32+ characters works.
- From **Razorpay** (test mode): your test API key and secret.
- From **Cloudinary**: your cloud name and API key/secret (found on
  their dashboard's home page).
- From **Resend**: your API key, plus `EMAIL_FROM=orders@liken.store`
  and your own real email as `OWNER_NOTIFY_EMAIL` (so you get notified
  of new orders and errors).
- From **Upstash**: the REST URL and token for the Redis database you made.
- `CRON_SECRET` → another random string, same method as above.
- `SEED_OWNER_EMAIL` → your real admin login email.
- `SEED_DEMO_PRODUCTS=false` → so your real launch doesn't start with
  12 fake chocolates in the catalogue (see `docs/WEBSITE_TOUR.md`'s
  last section if you'd rather keep them as a starting point instead).

Full details and the exact list are in `docs/DEPLOYMENT.md` section 4.

## Step 5 — Point the domain at your website

1. Back in Vercel, go to your project's **Settings → Domains** and add
   `liken.store`.
2. Vercel shows you one or two DNS records to add (usually something
   like "add an A record pointing to 76.76.21.21"). DNS records are
   just instructions, stored at your domain registrar, that say "when
   someone types liken.store, send them here."
3. Go back to wherever you bought the domain (Step 1) and add those
   exact records in its DNS settings page.
4. Wait — this can take anywhere from a few minutes to a few hours to
   "propagate" (spread across the internet's directory of domain
   names). Vercel will automatically detect it and issue a free HTTPS
   certificate (the padlock icon in a browser) once it does.

## Step 6 — Verify your email sending domain

Email services like Resend won't let just anyone send email "from"
`orders@liken.store` — that would let scammers impersonate any domain.
You prove you own it:

1. In Resend, go to **Domains** and add `liken.store`.
2. It gives you a few more DNS records (named SPF, DKIM, DMARC — these
   are just different proof-of-ownership mechanisms email providers
   check for).
3. Add those at your registrar too, same place as Step 5.
4. Wait for Resend to show the domain as verified.

## Step 7 — Connect Razorpay's webhook

A "webhook" is just Razorpay calling your website automatically the
moment a payment succeeds or fails, so your site's records stay
accurate even if the customer closes their browser mid-payment.

1. In Razorpay (still in test mode), go to **Settings → Webhooks**.
2. Add `https://liken.store/api/webhooks/razorpay`.
3. It gives you a secret key — put that in Vercel as
   `RAZORPAY_WEBHOOK_SECRET`.

## Step 8 — First deploy and setting up your real admin account

1. Deploy the site (Vercel does this automatically once it detects
   changes, or you can click Deploy manually).
2. From your own computer, with the production database values
   plugged in, run two commands (exact ones in `docs/DEPLOYMENT.md`
   section 8) that: set up the database's tables, and create your real
   OWNER login.
3. Log in at `https://liken.store/admin/login`. You'll be asked to set
   up two-factor authentication (an extra code from your phone, on top
   of your password) — this is mandatory for the Owner account, not
   optional, since it's the most powerful login on the site.
4. From there, replace the placeholder content: your real pickup
   address, your real opening hours/pickup schedule, your real
   products and photos, and the legal pages (Privacy Policy, Terms,
   Refund Policy) — all currently filled with placeholder text that
   says exactly that, so nothing fake accidentally goes live.

## Step 9 — Test everything with fake money first

Before any real payment happens: browse the live site yourself, add
something to cart, check out using one of Razorpay's published test
card numbers (not a real card), and confirm you get an order
confirmation email, the QR code works, and you can mark the order
through its stages in admin. This is the full dress rehearsal.

## Step 10 — Going live with real payments

This is the one step that needs your deliberate, explicit decision —
it's the point where real customers' real money starts moving. Once
Step 9's dress rehearsal works end to end:

1. In Razorpay, switch from test mode to live mode (they'll ask for
   some business verification documents at this point — standard for
   any Indian payment gateway).
2. Swap the test API keys in Vercel for the live ones Razorpay gives
   you.
3. Repeat Step 7 (the webhook) for live mode — test and live mode have
   separate webhook setups in Razorpay.
4. Do one small real payment yourself (your own card, smallest
   possible amount) to confirm live mode genuinely works before
   telling anyone else the store is open.

## What it costs, roughly

See `docs/COSTS_AND_GLOSSARY.md` for a full breakdown — short version:
the domain is the only guaranteed yearly cost (~$20-40/year), and every
hosting service above has a free tier that comfortably covers a small
store's traffic. You'd only start paying Vercel/Supabase/etc. once
you genuinely outgrow their free tiers, which for a new store is not
an immediate concern.
