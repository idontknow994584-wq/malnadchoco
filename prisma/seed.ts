/**
 * Seeds a fresh (empty) database with demo data so the site is
 * demonstrable before the owner's real catalogue and credentials arrive
 * (Build Spec Section 7.3). Safe to re-run: every create uses `upsert` on
 * a natural unique key (slug/sku/key), so running it twice doesn't
 * duplicate rows.
 *
 * Usage: `npx prisma db seed` (wired via prisma.config.ts migrations.seed).
 *
 * Env vars:
 * - SEED_OWNER_EMAIL / SEED_OWNER_PASSWORD — the real OWNER login for
 *   production. Omit SEED_OWNER_PASSWORD to get a generated one-time
 *   password printed to the console instead.
 * - SEED_DEMO_PRODUCTS=false — skip the sample categories/products/hero
 *   banner for a real launch. The owner's real catalogue belongs in
 *   admin, not in this script. Operational scaffolding checkout needs to
 *   function (pickup location/schedule, settings, legal-page stubs)
 *   always seeds regardless of this flag.
 */
import "dotenv/config";
import { hash } from "@node-rs/argon2";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("Set DATABASE_URL or DIRECT_URL before seeding.");
}
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

async function main() {
  console.log("Seeding database...");

  // --- Owner account -------------------------------------------------
  // Never hardcode a password. Read from env, or generate and print once
  // (Build Spec Section 7.3 — "credentials from env or printed once").
  const ownerEmail = process.env.SEED_OWNER_EMAIL ?? "owner@example.com";
  const ownerPassword = process.env.SEED_OWNER_PASSWORD ?? crypto.randomUUID();
  const ownerPasswordHash = await hash(ownerPassword);

  await db.adminUser.upsert({
    where: { email: ownerEmail },
    update: {},
    create: {
      name: "Owner",
      email: ownerEmail,
      passwordHash: ownerPasswordHash,
      role: "OWNER",
      isActive: true,
    },
  });

  if (!process.env.SEED_OWNER_PASSWORD) {
    console.log("—".repeat(60));
    console.log(`OWNER account created: ${ownerEmail}`);
    console.log(`Generated password (shown once): ${ownerPassword}`);
    console.log("Change this immediately after first login.");
    console.log("—".repeat(60));
  }

  // --- Demo catalogue (categories, sample products, hero banner) -------
  // Skippable for a real launch via SEED_DEMO_PRODUCTS=false: the owner's
  // real catalogue belongs in admin, not in this script. Everything below
  // this flag (pickup location/schedule, settings, legal-page stubs) is
  // operational scaffolding checkout needs to function at all, so it
  // always seeds regardless of this flag.
  const seedDemoProducts = process.env.SEED_DEMO_PRODUCTS !== "false";

  if (seedDemoProducts) {
    // --- Categories ------------------------------------------------------
    const categoryDefs = [
      { name: "Dark Chocolate", slug: "dark-chocolate", sortOrder: 1 },
      { name: "Milk Chocolate", slug: "milk-chocolate", sortOrder: 2 },
      { name: "White Chocolate", slug: "white-chocolate", sortOrder: 3 },
      { name: "Gift Boxes", slug: "gift-boxes", sortOrder: 4 },
      { name: "Festival Collections", slug: "festival-collections", sortOrder: 5 },
    ];
    const categories = new Map<string, string>();
    for (const def of categoryDefs) {
      const category = await db.category.upsert({
        where: { slug: def.slug },
        update: {},
        create: { ...def, isActive: true },
      });
      categories.set(def.slug, category.id);
    }

    // --- Products (12 realistic sample chocolates) ----------------------
    const productDefs = [
      {
        slug: "70-percent-dark-origin-bar",
        name: "70% Dark Origin Bar",
        category: "dark-chocolate",
        short: "Single-origin 70% dark chocolate bar with a clean, fruity finish.",
        isBestSeller: true,
        variants: [
          {
            name: "80 g bar",
            sku: "DRK-70-080",
            weightGrams: 80,
            pricePaise: 25000,
            stock: 40,
          },
        ],
      },
      {
        slug: "85-percent-extra-dark-bar",
        name: "85% Extra Dark Bar",
        category: "dark-chocolate",
        short: "Intense, low-sugar extra dark chocolate for serious cocoa lovers.",
        variants: [
          {
            name: "80 g bar",
            sku: "DRK-85-080",
            weightGrams: 80,
            pricePaise: 27000,
            stock: 35,
          },
        ],
      },
      {
        slug: "dark-chocolate-sea-salt-bites",
        name: "Dark Chocolate Sea Salt Bites",
        category: "dark-chocolate",
        short: "Bite-sized 60% dark chocolate pieces finished with flaked sea salt.",
        isFeatured: true,
        variants: [
          {
            name: "150 g box",
            sku: "DRK-SALT-150",
            weightGrams: 150,
            pricePaise: 32000,
            stock: 25,
          },
          {
            name: "300 g box",
            sku: "DRK-SALT-300",
            weightGrams: 300,
            pricePaise: 58000,
            stock: 15,
          },
        ],
      },
      {
        slug: "classic-milk-chocolate-bar",
        name: "Classic Milk Chocolate Bar",
        category: "milk-chocolate",
        short: "Smooth, creamy milk chocolate — an everyday favourite.",
        isBestSeller: true,
        variants: [
          {
            name: "80 g bar",
            sku: "MLK-CLS-080",
            weightGrams: 80,
            pricePaise: 20000,
            stock: 50,
          },
        ],
      },
      {
        slug: "milk-chocolate-hazelnut-bar",
        name: "Milk Chocolate Hazelnut Bar",
        category: "milk-chocolate",
        short: "Milk chocolate studded with roasted hazelnut pieces.",
        variants: [
          {
            name: "80 g bar",
            sku: "MLK-HZL-080",
            weightGrams: 80,
            pricePaise: 23000,
            stock: 30,
          },
        ],
      },
      {
        slug: "milk-chocolate-almond-pralines",
        name: "Milk Chocolate Almond Pralines",
        category: "milk-chocolate",
        short: "Handmade pralines with a crunchy almond praline centre.",
        isFeatured: true,
        variants: [
          {
            name: "Box of 12",
            sku: "MLK-PRL-012",
            weightGrams: 180,
            pricePaise: 45000,
            stock: 20,
          },
        ],
      },
      {
        slug: "white-chocolate-pistachio-bar",
        name: "White Chocolate Pistachio Bar",
        category: "white-chocolate",
        short: "White chocolate bar with slivers of roasted pistachio.",
        variants: [
          {
            name: "80 g bar",
            sku: "WHT-PIS-080",
            weightGrams: 80,
            pricePaise: 26000,
            stock: 20,
          },
        ],
      },
      {
        slug: "white-chocolate-rose-truffles",
        name: "White Chocolate Rose Truffles",
        category: "white-chocolate",
        short: "Delicate white chocolate truffles with a hint of rose.",
        variants: [
          {
            name: "Box of 9",
            sku: "WHT-RSE-009",
            weightGrams: 135,
            pricePaise: 42000,
            stock: 18,
          },
        ],
      },
      {
        slug: "assorted-pralines-gift-box",
        name: "Assorted Pralines Gift Box",
        category: "gift-boxes",
        short: "A curated assortment of our best pralines, gift-ready.",
        isBestSeller: true,
        isFeatured: true,
        variants: [
          {
            name: "Box of 16",
            sku: "GFT-AST-016",
            weightGrams: 240,
            pricePaise: 75000,
            stock: 25,
          },
          {
            name: "Box of 24",
            sku: "GFT-AST-024",
            weightGrams: 360,
            pricePaise: 105000,
            stock: 15,
          },
        ],
      },
      {
        slug: "premium-truffle-collection",
        name: "Premium Truffle Collection",
        category: "gift-boxes",
        short: "Our signature truffle collection in a keepsake gift box.",
        variants: [
          {
            name: "Box of 12",
            sku: "GFT-TRF-012",
            weightGrams: 200,
            pricePaise: 95000,
            stock: 12,
          },
        ],
      },
      {
        slug: "diwali-chocolate-hamper",
        name: "Diwali Chocolate Hamper",
        category: "festival-collections",
        short: "A festive hamper of assorted chocolates for Diwali gifting.",
        isFeatured: true,
        variants: [
          {
            name: "Large hamper",
            sku: "FST-DIW-001",
            weightGrams: 500,
            pricePaise: 150000,
            stock: 10,
          },
        ],
      },
      {
        slug: "rakhi-special-chocolate-box",
        name: "Rakhi Special Chocolate Box",
        category: "festival-collections",
        short: "A thoughtfully packed chocolate box for Raksha Bandhan.",
        variants: [
          {
            name: "Box of 10",
            sku: "FST-RKH-010",
            weightGrams: 160,
            pricePaise: 55000,
            stock: 16,
          },
        ],
      },
    ];

    for (const def of productDefs) {
      const product = await db.product.upsert({
        where: { slug: def.slug },
        update: {},
        create: {
          categoryId: categories.get(def.category)!,
          name: def.name,
          slug: def.slug,
          shortDescription: def.short,
          description: def.short,
          ingredients:
            "Cocoa mass, cocoa butter, sugar, milk solids (where applicable). Full ingredient list to be supplied by the owner.",
          allergens:
            "Contains milk. May contain traces of nuts. Full allergen declaration to be supplied by the owner.",
          storageInstructions:
            "Store in a cool, dry place away from direct sunlight, below 20°C where possible.",
          shelfLifeDays: 180,
          dietaryMark: "VEG",
          gstRateBps: 0,
          isFeatured: def.isFeatured ?? false,
          isBestSeller: def.isBestSeller ?? false,
          isActive: true,
          seoTitle: def.name,
          seoDescription: def.short,
        },
      });

      for (const [variantIndex, variant] of def.variants.entries()) {
        await db.productVariant.upsert({
          where: { sku: variant.sku },
          update: {},
          create: {
            productId: product.id,
            name: variant.name,
            sku: variant.sku,
            weightGrams: variant.weightGrams,
            pricePaise: variant.pricePaise,
            stockQuantity: variant.stock,
            trackInventory: true,
            lowStockThreshold: 5,
            isActive: true,
            sortOrder: variantIndex,
          },
        });
      }

      const existingImage = await db.productImage.findFirst({
        where: { productId: product.id },
      });
      if (!existingImage) {
        await db.productImage.create({
          data: {
            productId: product.id,
            // .png forces a raster response — placehold.co defaults to SVG,
            // which next/image's optimizer refuses by default (a real 400
            // caught by this milestone's Lighthouse pass, not a config choice
            // to work around: SVGs need an explicit, deliberate opt-in since
            // they can carry embedded scripts).
            url: `https://placehold.co/800x800/3B2314/FAF3E8.png?text=${encodeURIComponent(def.name)}`,
            publicId: `seed/${def.slug}`,
            altText: def.name,
            sortOrder: 0,
          },
        });
      }
    }
  }

  // --- Pickup location + Mon-Sat schedule ------------------------------
  // All primary keys are UUIDs (Section 7) — findFirst-then-create keeps
  // this idempotent without hand-picking a non-UUID id.
  let location = await db.pickupLocation.findFirst({
    where: { name: "Main pickup counter" },
  });
  if (!location) {
    location = await db.pickupLocation.create({
      data: {
        name: "Main pickup counter",
        address:
          "C/O Kannappa, Marasa Village, Sagar Taluk, Shivamoga Dist, Karnataka State",
        isActive: true,
      },
    });
  }

  // Monday (1) to Saturday (6): 10:00-19:00, 60-min slots, capacity 5.
  for (let weekday = 1; weekday <= 6; weekday++) {
    const existingSchedule = await db.pickupSchedule.findFirst({
      where: { locationId: location.id, weekday },
    });
    if (!existingSchedule) {
      await db.pickupSchedule.create({
        data: {
          locationId: location.id,
          weekday,
          opensAt: "10:00",
          closesAt: "19:00",
          slotMinutes: 60,
          capacityPerSlot: 5,
          isActive: true,
        },
      });
    }
  }

  // --- Default settings -------------------------------------------------
  const settingDefs: Array<{ key: string; valueJson: unknown }> = [
    { key: "brand_name", valueJson: "Malnad Choco" },
    { key: "logo_url", valueJson: "/brand/malnad-choco-logo.png" },
    { key: "tagline", valueJson: "ಪ್ರತಿ ಬ್ಯೆಟನಲ್ಲೂ ಮಲೆನಾಡಿನ ರುಚಿ" },
    {
      key: "address",
      valueJson:
        "C/O Kannappa, Marasa Village, Sagar Taluk, Shivamoga Dist, Karnataka State",
    },
    { key: "phone", valueJson: "7760882103" },
    { key: "business_email", valueJson: "malnadchoco@gmail.com" },
    { key: "fssai_number", valueJson: "21226145000122" },
    { key: "gstin", valueJson: "29AAVCM3167E1ZZ" },
    { key: "minimum_order_paise", valueJson: 0 },
    { key: "max_quantity_per_line", valueJson: 20 },
    { key: "reservation_minutes", valueJson: 15 },
    { key: "pickup_lead_time_hours", valueJson: 24 },
    { key: "pickup_booking_window_days", valueJson: 14 },
    { key: "gst_enabled", valueJson: false },
    {
      key: "allergen_notice",
      valueJson: "Please contact us for detailed allergen information.",
    },
    { key: "maintenance_mode", valueJson: false },
    {
      key: "feature_flags",
      valueJson: {
        "payments.directUpi": false,
        "payments.cashAtPickup": false,
        "payments.razorpayQr": false,
      },
    },
  ];
  for (const def of settingDefs) {
    await db.setting.upsert({
      where: { key: def.key },
      update: {},
      create: { key: def.key, valueJson: def.valueJson as never },
    });
  }

  // --- Content page stubs (owner must supply real wording) -------------
  const contentPages = [
    { slug: "privacy-policy", title: "Privacy Policy" },
    { slug: "terms", title: "Terms and Conditions" },
    { slug: "refund-policy", title: "Refund Policy" },
    { slug: "cancellation-policy", title: "Cancellation Policy" },
    { slug: "about", title: "About Us" },
  ];
  for (const page of contentPages) {
    await db.contentPage.upsert({
      where: { slug: page.slug },
      update: {},
      create: {
        slug: page.slug,
        title: page.title,
        bodyMarkdown: `_Placeholder — the owner must supply the real ${page.title.toLowerCase()} text before launch. See docs/OPEN_INPUTS.md._`,
      },
    });
  }

  // --- One banner --------------------------------------------------------
  if (seedDemoProducts) {
    const existingBanner = await db.banner.findFirst({ where: { placement: "HERO" } });
    if (!existingBanner) {
      await db.banner.create({
        data: {
          title: "Handmade chocolates, made fresh for pickup",
          subtitle: "Order online, collect at the shop.",
          placement: "HERO",
          isActive: true,
          sortOrder: 0,
        },
      });
    }
  }

  console.log("Seed complete.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.$disconnect();
  });
