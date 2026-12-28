import type { Metadata } from "next";
import { cacheTag } from "next/cache";
import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Breadcrumbs } from "@/components/products/breadcrumbs";
import { ImageGallery } from "@/components/products/image-gallery";
import { ProductPurchasePanel } from "@/components/products/product-purchase-panel";
import { ProductDetailSections } from "@/components/products/product-details-sections";
import { StickyMobileBar } from "@/components/products/sticky-mobile-bar";
import { ProductGrid } from "@/components/products/product-grid";
import { JsonLd } from "@/components/seo/json-ld";
import { getProductBySlug, getRelatedProducts } from "@/services/catalog.service";
import { getPublicSettings } from "@/services/content.service";
import { paiseToRupees } from "@/lib/money";
import { env } from "@/lib/env";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  "use cache";
  const { slug } = await params;
  cacheTag(`product-meta:${slug}`);
  const product = await getProductBySlug(slug);
  if (!product) return {};
  return {
    title: product.seoTitle || product.name,
    description: product.seoDescription || product.shortDescription || undefined,
    openGraph: {
      title: product.seoTitle || product.name,
      description: product.seoDescription || product.shortDescription || undefined,
      images: product.images[0] ? [product.images[0].url] : undefined,
    },
  };
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();

  const [related, settings] = await Promise.all([
    getRelatedProducts(product.categoryId, product.id),
    getPublicSettings(),
  ]);

  const startingPrice =
    product.variants.length > 0
      ? Math.min(...product.variants.map((v) => v.pricePaise))
      : null;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 pb-28 sm:px-6 sm:pb-10">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Product",
          name: product.name,
          description: product.shortDescription ?? undefined,
          image: product.images.map((img) => img.url),
          offers: product.variants.map((variant) => ({
            "@type": "Offer",
            price: paiseToRupees(variant.pricePaise).toFixed(2),
            priceCurrency: "INR",
            availability:
              variant.trackInventory && variant.stockQuantity <= 0
                ? "https://schema.org/OutOfStock"
                : "https://schema.org/InStock",
            url: `${env.NEXT_PUBLIC_APP_URL}/products/${product.slug}`,
          })),
        }}
      />
      <Breadcrumbs
        items={[
          { label: "Shop", href: "/products" },
          { label: product.category.name, href: `/categories/${product.category.slug}` },
          { label: product.name },
        ]}
      />

      <div className="grid gap-10 lg:grid-cols-2">
        <ImageGallery
          images={product.images.map((img) => ({ url: img.url, altText: img.altText }))}
          productName={product.name}
        />

        <div>
          <Badge tone={product.dietaryMark === "VEG" ? "success" : "warning"}>
            {product.dietaryMark === "VEG" ? "Veg" : "Non-veg"}
          </Badge>
          <h1 className="mt-2 font-[family-name:var(--font-heading)] text-3xl font-semibold text-[var(--color-ink-text)]">
            {product.name}
          </h1>
          {product.shortDescription && (
            <p className="mt-2 text-sm text-[var(--color-ink-text)]/70">
              {product.shortDescription}
            </p>
          )}

          <div id="buy-box" className="mt-6 scroll-mt-20">
            <ProductPurchasePanel
              variants={product.variants}
              maxQuantityPerLine={settings.maxQuantityPerLine}
            />
          </div>

          <ProductDetailSections
            description={product.description}
            ingredients={product.ingredients}
            allergens={product.allergens}
            storageInstructions={product.storageInstructions}
            shelfLifeDays={product.shelfLifeDays}
            nutritionInfo={product.nutritionInfo}
            allergenNotice={settings.allergenNotice}
          />
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-16">
          <h2 className="mb-6 font-[family-name:var(--font-heading)] text-2xl font-semibold text-[var(--color-ink-text)]">
            You might also like
          </h2>
          <ProductGrid products={related} />
        </section>
      )}

      <StickyMobileBar startingPricePaise={startingPrice} />
    </div>
  );
}
