import type { PickupLocation } from "@prisma/client";

export function PickupInfoStrip({
  pickupLocation,
  whatsappNumber,
}: {
  pickupLocation: PickupLocation | null;
  whatsappNumber: string | null;
}) {
  if (!pickupLocation) return null;

  return (
    <section className="border-y border-[var(--color-cocoa-dark)]/10 bg-white">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-3 px-4 py-8 text-center sm:px-6">
        <h2 className="font-[family-name:var(--font-heading)] text-xl font-semibold text-[var(--color-ink-text)]">
          Pickup at {pickupLocation.name}
        </h2>
        <p className="text-sm text-[var(--color-ink-text)]/70">
          {pickupLocation.address}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-4 text-sm">
          {pickupLocation.mapUrl && (
            <a
              href={pickupLocation.mapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-[var(--color-cocoa-dark)] underline underline-offset-4"
            >
              View on map
            </a>
          )}
          {whatsappNumber && (
            <a
              href={`https://wa.me/${whatsappNumber}`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-[var(--color-cocoa-dark)] underline underline-offset-4"
            >
              Message us on WhatsApp
            </a>
          )}
        </div>
      </div>
    </section>
  );
}
