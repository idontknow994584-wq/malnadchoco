import { AnnouncementBar } from "@/components/layout/announcement-bar";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { WhatsAppButton } from "@/components/layout/whatsapp-button";
import { JsonLd } from "@/components/seo/json-ld";
import {
  getActiveBanners,
  getPrimaryPickupLocation,
  getPublicSettings,
} from "@/services/content.service";
import { getCartTotals, getCurrentCart } from "@/services/cart.service";
import { env } from "@/lib/env";

// Every storefront page reads live settings/banners/pickup data per
// request (Build Spec Section 10: these responses are never cached), so
// this whole route group is intentionally a blocking, non-instant render
// rather than a prerendered static shell. Revisit with Suspense boundaries
// in Milestone 9 if instant navigation becomes a priority.
export const instant = false;

export default async function StoreLayout({ children }: LayoutProps<"/">) {
  const [settings, pickupLocation, announcementBanners] = await Promise.all([
    getPublicSettings(),
    getPrimaryPickupLocation(),
    getActiveBanners("ANNOUNCEMENT"),
  ]);

  const cart = await getCurrentCart();
  const cartItemCount = cart
    ? (await getCartTotals(cart.id, settings.maxQuantityPerLine)).itemCount
    : 0;

  return (
    <div className="flex min-h-screen flex-col">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "LocalBusiness",
          name: settings.brandName,
          ...(pickupLocation?.address ? { address: pickupLocation.address } : {}),
          ...(settings.phone ? { telephone: settings.phone } : {}),
          url: env.NEXT_PUBLIC_APP_URL,
        }}
      />
      <AnnouncementBar banner={announcementBanners[0] ?? null} />
      <Header settings={settings} cartItemCount={cartItemCount} />
      <main className="flex-1">{children}</main>
      <Footer settings={settings} pickupLocation={pickupLocation} />
      <WhatsAppButton whatsappNumber={settings.whatsappNumber} />
    </div>
  );
}
