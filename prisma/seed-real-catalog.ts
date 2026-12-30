/**
 * Loads Malnad Choco's actual (non-demo) launch catalogue and About page
 * copy. Kept separate from seed.ts on purpose: seed.ts's demo catalogue is
 * meant to be replaced by the owner's real data entered in admin, but this
 * project's local dev database (PGlite) is ephemeral and has already been
 * wiped and rebuilt from scratch more than once, which would otherwise lose
 * this real business data. Safe to re-run — every write is an upsert.
 *
 * Usage: `npx tsx prisma/seed-real-catalog.ts`
 */
import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("Set DATABASE_URL or DIRECT_URL before running this.");
}
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

function slugify(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

async function main() {
  console.log("Loading Malnad Choco's real catalogue + About page...");

  // --- About page: the founders' own story, in their words -------------
  const aboutBodyMarkdown = `Every successful brand begins with a dream — and ours started in the hills of the Malnad.

## Our Story

Malnad Choco was born from a simple idea: to build a chocolate brand of our own, rooted in the beautiful Malnad region of Karnataka. What began as a personal ambition — the drive to become entrepreneurs, backed by hard work, self-belief and quiet determination — has grown into a journey of turning a small dream into a real, growing business.

We make our chocolate the way we'd want to receive it: honestly, carefully, and in small batches, so every bar and every pack reflects the care that went into it.

> ಪ್ರತಿಯೊಂದು ಯಶಸ್ವಿ ಬ್ರ್ಯಾಂಡ್‌ನ ಹಿಂದೆ ಒಂದು ಕನಸು ಇರುತ್ತದೆ.
> ಕರ್ನಾಟಕದ ಸುಂದರ ಮಲೆನಾಡು ಪ್ರದೇಶದಿಂದ ಒಂದು ಸ್ವಂತ ಚಾಕೊಲೇಟ್ ಬ್ರ್ಯಾಂಡ್ ನಿರ್ಮಿಸಬೇಕೆಂಬ ಕನಸಿನೊಂದಿಗೆ Malnad Choco ಸಂಸ್ಥಾಪಕರ ಪಯಣ ಆರಂಭವಾಯಿತು.
> ಉದ್ಯಮಿಯಾಗಬೇಕೆಂಬ ಆಸಕ್ತಿ, ಪರಿಶ್ರಮ, ಆತ್ಮವಿಶ್ವಾಸ ಮತ್ತು ದೃಢಸಂಕಲ್ಪದೊಂದಿಗೆ ಒಂದು ಸಣ್ಣ ಕನಸನ್ನು ದೊಡ್ಡ ಉದ್ಯಮವನ್ನಾಗಿ ಬೆಳೆಸುವ ಪ್ರಯತ್ನವೇ ಈ ಪಯಣ.

## Where We're From

We're based in Marasa, Sagar Taluk, Shivamogga District — in the heart of the Malnad, a region known for its coffee estates, forests and monsoon-fed hills. That landscape is part of our identity, and it's why it appears in our branding and our name.

## What Drives Us

We believe a small, determined team can build something that stands on quality rather than scale. Every product we release carries that same intent — thoughtfully made, honestly labelled, and built to grow one customer at a time.`;

  await db.contentPage.upsert({
    where: { slug: "about" },
    update: { title: "About Us", bodyMarkdown: aboutBodyMarkdown },
    create: { slug: "about", title: "About Us", bodyMarkdown: aboutBodyMarkdown },
  });
  console.log("- About page set.");

  // --- Retire the demo-only categories/products from the live catalogue ---
  const darkCat = await db.category.findFirst({ where: { name: "Dark Chocolate" } });
  if (darkCat) {
    await db.product.updateMany({
      where: { categoryId: darkCat.id, deletedAt: null },
      data: { isActive: false, deletedAt: new Date() },
    });
    await db.category.update({ where: { id: darkCat.id }, data: { isActive: false } });
  }
  const milkCat = await db.category.upsert({
    where: { slug: "milk-chocolate" },
    update: { isActive: true, imageUrl: "/products/milk-chocolate-bar.jpg" },
    create: {
      name: "Milk Chocolate",
      slug: "milk-chocolate",
      isActive: true,
      sortOrder: 0,
      imageUrl: "/products/milk-chocolate-bar.jpg",
    },
  });
  // Archive any OTHER product in Milk Chocolate that isn't our real bar
  // (i.e. leftover demo products), without touching the real one below.
  await db.product.updateMany({
    where: {
      categoryId: milkCat.id,
      deletedAt: null,
      slug: { not: "milk-chocolate-bar" },
    },
    data: { isActive: false, deletedAt: new Date() },
  });
  console.log("- Retired demo Dark/Milk Chocolate products.");

  const nutsCat = await db.category.upsert({
    where: { slug: "nuts" },
    update: { isActive: true, imageUrl: "/products/chocolate-coated-peanuts.jpg" },
    create: {
      name: "Nuts",
      slug: "nuts",
      isActive: true,
      sortOrder: 1,
      imageUrl: "/products/chocolate-coated-peanuts.jpg",
    },
  });

  // --- The 4 real products -----------------------------------------------
  const products: Array<{
    categoryId: string;
    name: string;
    shortDescription: string;
    ingredients: string | null;
    allergens: string;
    weightGrams: number;
    sku: string;
    image: string;
    pricePaise: number;
  }> = [
    {
      categoryId: milkCat.id,
      name: "Milk Chocolate Bar",
      shortDescription: "Rich Milk Chocolate — premium handcrafted bar.",
      ingredients:
        "Sugar, Cocoa Solids, Cocoa Butter, Milk Solids, Emulsifier (INS 322), Natural Flavour.",
      allergens: "Contains Milk. May contain traces of Nuts & Soy.",
      weightGrams: 12,
      sku: "MLK-BAR-012",
      image: "milk-chocolate-bar.jpg",
      pricePaise: 1000, // ₹10, confirmed by the owner
    },
    {
      categoryId: nutsCat.id,
      name: "Chocolate Coated Peanuts",
      shortDescription: "Rich Milk Chocolate & Premium Peanuts — premium handcrafted.",
      ingredients: null,
      allergens:
        "Contains Milk, Peanuts. Full allergen declaration to be confirmed by the owner.",
      weightGrams: 150,
      sku: "NUT-PNT-150",
      image: "chocolate-coated-peanuts.jpg",
      pricePaise: 20000, // ₹200, confirmed by the owner
    },
    {
      categoryId: nutsCat.id,
      name: "Chocolate Coated Almonds",
      shortDescription: "Rich Milk Chocolate & Premium Almonds — premium handcrafted.",
      ingredients: null,
      allergens:
        "Contains Milk, Almonds (Tree Nuts). Full allergen declaration to be confirmed by the owner.",
      weightGrams: 150,
      sku: "NUT-ALM-150",
      image: "chocolate-coated-almonds.jpg",
      pricePaise: 20000, // ₹200, confirmed by the owner
    },
    {
      categoryId: nutsCat.id,
      name: "Chocolate Coated Cashew Nuts",
      shortDescription: "Rich Milk Chocolate & Premium Cashews — premium handcrafted.",
      ingredients: null,
      allergens:
        "Contains Milk, Cashews (Tree Nuts). Full allergen declaration to be confirmed by the owner.",
      weightGrams: 150,
      sku: "NUT-CSH-150",
      image: "chocolate-coated-cashews.jpg",
      pricePaise: 20000, // ₹200, confirmed by the owner
    },
  ];

  for (const p of products) {
    const slug = slugify(p.name);
    const product = await db.product.upsert({
      where: { slug },
      update: {
        categoryId: p.categoryId,
        isActive: true,
        deletedAt: null,
      },
      create: {
        categoryId: p.categoryId,
        name: p.name,
        slug,
        shortDescription: p.shortDescription,
        description: p.shortDescription,
        ingredients: p.ingredients,
        allergens: p.allergens,
        storageInstructions:
          "Store in a cool, dry place away from direct sunlight, below 20°C where possible.",
        shelfLifeDays: 180,
        dietaryMark: "VEG",
        gstRateBps: 0,
        isFeatured: false,
        isBestSeller: false,
        isActive: true,
        seoTitle: p.name,
        seoDescription: p.shortDescription,
      },
    });

    await db.productVariant.upsert({
      where: { sku: p.sku },
      update: { pricePaise: p.pricePaise },
      create: {
        productId: product.id,
        name: `${p.weightGrams} g`,
        sku: p.sku,
        weightGrams: p.weightGrams,
        pricePaise: p.pricePaise,
        stockQuantity: 0,
        trackInventory: true,
        lowStockThreshold: 5,
        isActive: true,
        sortOrder: 0,
      },
    });

    const existingImage = await db.productImage.findFirst({
      where: { productId: product.id },
    });
    if (!existingImage) {
      await db.productImage.create({
        data: {
          productId: product.id,
          url: `/products/${p.image}`,
          publicId: `local/products/${p.image}`,
          altText: p.name,
          sortOrder: 0,
        },
      });
    }
    console.log(`- ${p.name} -> ${slug}`);
  }

  console.log("Done. Remember: stock quantities are all 0 — set real starting stock in");
  console.log("admin > Inventory before launch.");
}

main()
  .then(() => db.$disconnect())
  .catch(async (error) => {
    console.error(error);
    await db.$disconnect();
    process.exit(1);
  });
