# Open Inputs

These are business facts, legal wording, or decisions only the owner can supply.
Nothing below has been invented — placeholders are used in the code/content until
the owner fills these in. The admin panel will show a warning for anything legal,
tax, food-safety, privacy or refund related that is still a placeholder.

Status: the Section 22 Owner Decision Sheet was supplied blank except for one
explicit instruction from the owner: **domain name = liken.store**. Everywhere
else, this build uses the ★ recommended defaults from Section 22 and the
[DEFAULT] values from Sections 1–21. Anything the owner wants changed can be
edited later in admin, or flagged back to us.

## Confirmed by owner (this session)

- Domain name: **liken.store** (overrides the ★ `.in` suggestion in O1)

## Working assumption, needs owner confirmation

- **Brand name**: kept as the generic placeholder "Choco Brand" (per Section
  3.1's own placeholder convention) rather than assuming it equals the
  domain. Edit `Setting.brand_name` in admin once decided — everything
  (header, footer, emails, receipts, SEO) reads from that one setting.

## Business details (Section A) — blank, placeholders in use

- A2 Tagline
- A3 Owner's name
- A4 Short business description
- A5 Shop address (street, city, state, PIN)
- A6 Business phone number
- A7 WhatsApp number (country code format)
- A8 Business email shown on site
- A9 Order-notification email
- A10 Instagram / Facebook / other social URLs
- A11 GST registration status + GSTIN + legal name (GST features default OFF
  until confirmed, per the spec's own "not sure" rule)
- A12 FSSAI licence number
- A13 Customer complaints contact

## Brand and design (Section B)

- B1 Logo: none supplied yet → simple text logo ("Liken") used until provided
- B2 Colours: using ★ default (cocoa brown + gold, tokens in Section 3.2)
- B6 Reference websites: none supplied

## Products (Section C)

- No product list / CSV supplied yet. `prisma/seed.ts` will ship 12 realistic
  sample chocolate products (per Section 3, last paragraph) so the site is
  demonstrable. Real catalogue to be imported later via the CSV template
  (Section 13.2) once the owner supplies it.
- C7 Default GST rate: left at 0 / GST disabled until the owner confirms
  registration status with an accountant.

## Pickup (Section G)

- G2 Pickup location: defaulting to ★ one location, name/address/phone/map
  link all placeholders ("Liken Chocolate Shop", address TBD).
- G4 Opening hours per weekday: not supplied. Using Mon–Sat 10:00–19:00,
  Sunday closed, as a placeholder (matches the "Monday to Saturday" seed
  schedule required by Section 7.3). Fully editable in admin.
- G9 Known holidays/closed dates: none supplied.
- G10 Pickup instructions text: placeholder, editable in admin.
- G5–G8 (slot length, capacity, lead time, booking window): using the
  [DEFAULT] values — 60-minute slots, capacity 5, 24h lead time, 14-day
  booking window.

## Policies (Section N) — legal text, never invented

- N1 Privacy policy: not supplied → placeholder page stating the owner must
  supply real wording, with a visible admin warning.
- N2 Terms and conditions: same treatment.
- N3 Refund policy text: same treatment.
- N4 Cancellation policy text: same treatment.
- N6 Allergen notice wording: placeholder ("Please contact us for detailed
  allergen information"), editable `allergen_notice` setting.
- N7 FSSAI number: placeholder, shown in footer/receipts once supplied.
- N8 GST invoicing: left off until owner confirms with an accountant (N9
  retention period also pending accountant advice, per Section 9.5).

Checkout will be **blocked in live mode** if Terms/Refund pages are still
empty placeholders, per Section 12. This only matters once we go live —
not an issue during development.

## Payments (Section I)

- Razorpay in **test mode only**. No live keys will be used and no paid plan
  activated without explicit owner approval (Section 0, rule 7).
- I5 extra payment methods (direct UPI, cash-at-pickup, Razorpay QR): all
  default OFF (feature flags), per Section 14.8. Not built in the core
  milestones; can be added in M8 if the owner wants them.

## Accounts the owner must create and own (Section 21.1)

GitHub, Vercel, Supabase, Cloudinary, Razorpay (business KYC + bank account),
Resend, Upstash, and the domain registrar for liken.store. None of these
exist yet for this project — will be needed starting around M1 (Supabase/
GitHub) and M6 (Razorpay/Resend/Cloudinary/Upstash accounts, test keys only).

## Paid plans

Nothing paid will be activated. All development uses free tiers. We will
ask explicitly before any paid plan (Vercel Pro, Supabase Pro, etc.) is
turned on, per Section 21.4.
