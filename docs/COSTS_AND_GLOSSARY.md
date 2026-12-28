# Costs and glossary

A companion to `docs/GOING_LIVE_GUIDE.md` — what each service costs,
and what the unfamiliar terms in these docs actually mean. Prices
change over time and vary by region/promo, so treat the numbers below
as "roughly this, check the current price before paying" rather than
exact quotes.

## What it costs

| Service                         | Free tier                                                                                                                                                                | When you'd pay                                                                                                                                       |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Domain (liken.store)**        | No free option — this is the one guaranteed cost                                                                                                                         | Roughly $20-40 for the first year, often more at renewal (registrars commonly discount year one); paid yearly, forever, as long as you keep the site |
| **Vercel** (hosting)            | Generous free ("Hobby") tier: enough bandwidth and build time for a small store's real traffic                                                                           | If the store gets genuinely busy (well beyond a small local shop's traffic), Vercel's paid "Pro" plan starts around $20/month                        |
| **Supabase** (database)         | Free tier includes a real production-grade Postgres database, paused after a week of total inactivity (which won't happen once the site is live and getting any traffic) | Paid tier (~$25/month) mainly buys more storage, no auto-pause, and daily backups with longer retention                                              |
| **Cloudinary** (product photos) | Free tier: thousands of images, generous bandwidth — plenty for a product catalogue of dozens to low hundreds of items                                                   | Paid only if you have an enormous number of very high-traffic images                                                                                 |
| **Razorpay** (payments)         | No subscription fee — they take a small percentage (roughly 2%, check their current published rate) of each transaction instead                                          | You only ever pay per successful sale, never a flat fee                                                                                              |
| **Resend** (emails)             | Free tier: a few thousand emails/month, far more than a small store needs                                                                                                | Paid tiers start cheap (~$20/month) once you exceed the free volume                                                                                  |
| **Upstash** (rate-limiting)     | Free tier: far more requests/day than a small site's login page will ever see                                                                                            | Pay-as-you-go beyond that, but realistically this stays free indefinitely at this scale                                                              |

**Bottom line:** budget for the domain (~$20-40/year) as a real,
certain cost. Everything else is very likely free until the store is
successful enough that paying for more capacity is a good problem to
have.

## Glossary

**Domain / registrar** — `liken.store` is the domain; a registrar
(Namecheap, Porkbun, GoDaddy, etc.) is the company you rent it from,
year to year.

**DNS (Domain Name System)** — the internet's phone book: it's how
typing `liken.store` into a browser turns into "go find the computer
at this address." DNS _records_ are entries you add at your registrar
that say where different things live (the website, email servers,
etc.).

**Hosting** — the company that actually runs your website's code and
serves pages to visitors. We're using Vercel.

**Serverless** — the way Vercel runs your code: instead of one
computer that's always on, your site's code runs in short-lived copies
that spin up on demand and disappear afterward. Cheaper and scales
automatically, but means the app can't rely on "remembering" anything
in its own memory between requests — which is why Upstash exists (see
`docs/GOING_LIVE_GUIDE.md`'s explanation).

**Database** — where your products, orders, and customer details are
permanently stored (as opposed to the website's _code_, which has no
memory of its own). We're using Supabase, which runs Postgres, a
widely-used type of database.

**API key / secret** — a password-like string that proves to a service
(Razorpay, Cloudinary, etc.) that a request is really coming from your
app and not an impostor. Treated like a password: never shared
publicly, never put directly in the website's code, only entered into
Vercel's private settings.

**Environment variable** — a setting (often an API key, sometimes just
a plain value like your site's own address) that the app reads when it
starts up, kept separate from the code itself so secrets never end up
visible in the public GitHub repository.

**Webhook** — a service (like Razorpay) calling your website
automatically when something happens on their end (a payment
succeeds), rather than your website having to constantly ask "did it
work yet?"

**Test mode / live mode (Razorpay)** — test mode lets you run through
the entire payment flow using fake card numbers Razorpay publishes for
this purpose — nothing real happens, no real money moves. Live mode is
the real thing. Razorpay requires some business verification
paperwork before it unlocks live mode.

**SSL / HTTPS / the padlock icon** — the certificate that encrypts
traffic between a visitor's browser and your site (so, for example, a
password typed into your admin login can't be read by someone
intercepting the connection). Vercel issues and renews this
automatically once your domain is pointed at it — nothing to buy or
manage yourself.

**2FA / TOTP (two-factor authentication)** — logging in with your
password _plus_ a constantly-changing 6-digit code from an app on your
phone (like Google Authenticator). Required for the Owner admin
account in this app specifically because it's the most powerful login
on the site.

**Pickup token / QR code** — a unique code generated for each order
that a customer shows at pickup; staff scan it in admin to confirm
collection in one tap, with no risk of marking the wrong order
collected by mistake.

**Seed data** — the sample content (`prisma/seed.ts`) that fills the
site with realistic-looking products and settings so it's demonstrable
before your real catalogue is ready. Entirely optional to keep —
`docs/GOING_LIVE_GUIDE.md` covers turning it off for a from-scratch
real launch.

**Placeholder text** — text the app deliberately shows as an obvious
stand-in (e.g. "Address to be confirmed by the owner") rather than
inventing something that sounds real but isn't — used anywhere legal,
tax, or food-safety wording would otherwise require guessing. All
flagged together in `docs/OPEN_INPUTS.md`.
