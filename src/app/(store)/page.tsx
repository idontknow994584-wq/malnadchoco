import { Hero } from "@/components/home/hero";
import { CategoryTiles } from "@/components/home/category-tiles";
import { ProductSection } from "@/components/home/product-section";
import { PromoBanner } from "@/components/home/promo-banner";
import { AboutSnippet } from "@/components/home/about-snippet";
import { Testimonials } from "@/components/home/testimonials";
import { InstagramTiles } from "@/components/home/instagram-tiles";
import { PickupInfoStrip } from "@/components/home/pickup-info-strip";
import {
  getActiveBanners,
  getInstagramTiles,
  getPrimaryPickupLocation,
  getPublicSettings,
  getTestimonials,
} from "@/services/content.service";
import {
  getActiveCategories,
  getBestSellers,
  getFeaturedProducts,
} from "@/services/catalog.service";

// Homepage renders in the order of Build Spec Section 11.2. Optional
// sections (promo, about, testimonials, Instagram, pickup strip) render
// nothing when there is no content, rather than being deleted from the
// tree, so the owner can switch them on later with no code change.
export default async function HomePage() {
  const [
    settings,
    pickupLocation,
    heroBanners,
    promoBanners,
    categories,
    bestSellers,
    featured,
    testimonials,
    instagramTiles,
  ] = await Promise.all([
    getPublicSettings(),
    getPrimaryPickupLocation(),
    getActiveBanners("HERO"),
    getActiveBanners("PROMO"),
    getActiveCategories(),
    getBestSellers(),
    getFeaturedProducts(),
    getTestimonials(),
    getInstagramTiles(),
  ]);

  return (
    <>
      <Hero banner={heroBanners[0] ?? null} />
      <CategoryTiles categories={categories} />
      <ProductSection title="Best sellers" products={bestSellers} />
      <ProductSection title="Featured collection" products={featured} />
      <PromoBanner banner={promoBanners[0] ?? null} />
      <AboutSnippet brandName={settings.brandName} tagline={settings.tagline} />
      <Testimonials testimonials={testimonials} />
      <InstagramTiles tiles={instagramTiles} instagramUrl={settings.instagramUrl} />
      <PickupInfoStrip
        pickupLocation={pickupLocation}
        whatsappNumber={settings.whatsappNumber}
      />
    </>
  );
}
