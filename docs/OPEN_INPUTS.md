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
- **Brand name**: Malnad Choco (Setting.brand_name)
- **Legal entity**: Malnad Choco Company Private Limited
- **Directors**: Tharun T, Vinoda
- **Logo**: supplied as `public/brand/malnad-choco-logo.png` (background
  removed, transparent PNG), wired via `Setting.logo_url` — shown in the
  site header, falls back to the text brand name if ever cleared
- **Tagline (Kannada)**: "ಪ್ರತಿ ಬ್ಯೆಟನಲ್ಲೂ ಮಲೆನಾಡಿನ ರುಚಿ" (transcribed
  directly from the owner's product wrapper artwork), Setting.tagline
- A5 Business/registered address: C/O Kannappa, Marasa Village, Sagar
  Taluk, Shivamoga Dist, Karnataka State (Setting.address) — owner
  confirmed this is also the pickup-counter address (PickupLocation
  "Main pickup counter"), so both now use the same text.
- A6 Business phone: 7760882103 (Setting.phone)
- A8 Business email: malnadchoco@gmail.com (Setting.business_email)
- A11 GSTIN: 29AAVCM3167E1ZZ (Setting.gstin) — registered, confirmed via
  GST REG-06 certificate. **GST-on-invoices is still left OFF**
  (Setting.gst_enabled) — flip it in admin → Settings once the owner
  confirms invoices should show GST line items; this is a business/tax
  decision, not just a data-entry one.
- A12 FSSAI licence number: 21226145000122 (Setting.fssai_number),
  confirmed via FSSAI Registration Certificate (valid 13-09-2026 to
  12-09-2031 — the annual fee must be paid on time at foscos.fssai.gov.in
  to keep it active)

## Working assumption, needs owner confirmation

- **Colours**: owner confirmed the existing ★ default theme (cocoa brown +
  gold, tokens in Section 3.2) is fine as-is — no brand colour change needed.

## Business details (Section A) — blank, placeholders in use

- A2 Tagline: now set in English via the Kannada line above; an English
  translation/tagline hasn't been separately requested
- A3 Owner's name: see directors above; no single "owner" field exists in
  settings since this is a private limited company, not a sole
  proprietorship — flag if a specific name should appear signed on legal
  pages
- A4 Short business description
- A7 WhatsApp number (country code format) — phone number given works as
  the regular contact number; confirm if WhatsApp should use the same
  number or a different one
- A9 Order-notification email — confirm if this should also be
  malnadchoco@gmail.com, or a different inbox (see docs/GOING_LIVE_GUIDE.md)
- A10 Instagram / Facebook / other social URLs
- A13 Customer complaints contact

## Brand and design (Section B)

- B6 Reference websites: none supplied

## Products (Section C)

- **Real launch catalogue is now live** (replacing the demo products):
  2 categories (Milk Chocolate, Nuts), 4 products (Milk Chocolate Bar,
  Chocolate Coated Peanuts/Almonds/Cashew Nuts), using the owner's own
  product photos. Loaded via `prisma/seed-real-catalog.ts` (run with
  `npm run db:seed:real-catalog`) — kept as a separate, re-runnable script
  so this real data survives a dev-database reset, and so it can later be
  run once against the real production database too.
  - **Prices confirmed by owner**: Milk Chocolate Bar ₹10, Chocolate Coated
    Peanuts ₹200. **Still placeholders (₹1, obviously wrong on purpose)**:
    Chocolate Coated Almonds and Chocolate Coated Cashew Nuts — owner only
    gave pricing for the bar and the peanuts so far.
  - **Stock quantities are all 0** ("Sold out" on the live site) — nothing
    has been set yet. Use admin → Inventory → Adjust to set real starting
    stock before launch.
  - Ingredients/allergens for the 3 nut pouches are placeholders (only the
    front-of-pack marketing copy was visible in the supplied photos, not a
    full nutrition/allergen panel) — needs the owner to supply the back-of
    -pack text.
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
