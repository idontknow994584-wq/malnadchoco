# Liken — chocolate store (placeholder brand name)

Pickup-only e-commerce site for a chocolate brand in India. Built from
`docs/REQUIREMENTS_CHECKLIST.md`, which is generated from the attached build
specification (customer storefront + admin dashboard + Next.js/Prisma/
Supabase backend, Razorpay payments, Cloudinary images, Resend email).

Domain: **liken.store**. See `docs/OPEN_INPUTS.md` for everything still
pending from the owner (brand name, address, GST status, policy text, etc.)
and `docs/ROADMAP.md` for what is deliberately out of scope for v1.

## Status

Milestone 1 (foundation) in progress — see `docs/REQUIREMENTS_CHECKLIST.md`.

## Getting started

```bash
npm install
cp .env.example .env   # fill in real values — see Section 6 of the spec
npx prisma generate
npm run dev
```

The app will refuse to start if any required env var in `.env` is missing
(`src/lib/env.ts` validates everything at startup). `DATABASE_URL` and
`DIRECT_URL` need a real Supabase Postgres project — see
`docs/DEPLOYMENT.md` once it exists (Milestone 10), or ask the owner for the
project's connection strings in the meantime.

## Scripts

- `npm run dev` — local dev server
- `npm run build` / `npm start` — production build/run
- `npm run lint` — ESLint
- `npm test` — unit/integration tests (Vitest)
- `npx tsc --noEmit` — type check
- `npx prisma migrate dev` — apply migrations locally
- `npx prisma db seed` — seed sample data (Milestone 2)

## Project structure

See Section 5 of the build spec. Route handlers stay thin — business logic
lives in `src/services/` and is unit-testable without HTTP.

## Rules that apply throughout the build

- The server is the sole authority on price, stock, tax and totals — never
  the browser.
- Money is always an integer number of paise, never a float.
- No live payment keys, paid subscriptions, or production deploys without
  the owner's explicit approval.
- No invented legal/tax/food-safety/privacy/refund wording — see
  `docs/OPEN_INPUTS.md`.
