import type { Metadata } from "next";
import { ContactForm } from "@/components/contact-form";
import { getPrimaryPickupLocation, getPublicSettings } from "@/services/content.service";

export const metadata: Metadata = { title: "Contact Us" };

export default async function ContactPage() {
  const [settings, pickupLocation] = await Promise.all([
    getPublicSettings(),
    getPrimaryPickupLocation(),
  ]);

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="mb-6 font-[family-name:var(--font-heading)] text-3xl font-semibold text-[var(--color-ink-text)]">
        Contact Us
      </h1>

      <div className="mb-10 grid gap-4 text-sm text-[var(--color-ink-text)]/80 sm:grid-cols-2">
        {pickupLocation?.address && (
          <div>
            <h2 className="font-semibold text-[var(--color-ink-text)]">Visit us</h2>
            <p>{pickupLocation.address}</p>
            {pickupLocation.mapUrl && (
              <a
                href={pickupLocation.mapUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[var(--color-cocoa-dark)] underline underline-offset-4"
              >
                View on map
              </a>
            )}
          </div>
        )}
        <div>
          <h2 className="font-semibold text-[var(--color-ink-text)]">Reach us</h2>
          {settings.phone && <p>{settings.phone}</p>}
          {settings.email && <p>{settings.email}</p>}
          {settings.whatsappNumber && (
            <a
              href={`https://wa.me/${settings.whatsappNumber}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[var(--color-cocoa-dark)] underline underline-offset-4"
            >
              Message us on WhatsApp
            </a>
          )}
        </div>
      </div>

      <ContactForm />
    </div>
  );
}
