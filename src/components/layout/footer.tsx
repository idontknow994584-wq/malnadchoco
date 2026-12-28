import Link from "next/link";
import type { PublicSettings } from "@/services/content.service";
import type { PickupLocation } from "@prisma/client";

const policyLinks = [
  { href: "/privacy-policy", label: "Privacy Policy" },
  { href: "/terms", label: "Terms" },
  { href: "/refund-policy", label: "Refund Policy" },
  { href: "/cancellation-policy", label: "Cancellation Policy" },
];

export function Footer({
  settings,
  pickupLocation,
}: {
  settings: PublicSettings;
  pickupLocation: PickupLocation | null;
}) {
  const year = new Date().getFullYear();

  return (
    <footer className="mt-16 border-t border-[var(--color-cocoa-dark)]/10 bg-[var(--color-cocoa-dark)] text-[var(--color-cream-bg)]">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-3">
        <div>
          <h2 className="font-[family-name:var(--font-heading)] text-lg font-semibold">
            {settings.brandName}
          </h2>
          {settings.tagline && (
            <p className="mt-2 text-sm opacity-80">{settings.tagline}</p>
          )}
          <div className="mt-4 space-y-1 text-sm opacity-80">
            {pickupLocation?.address && <p>{pickupLocation.address}</p>}
            {settings.phone && <p>{settings.phone}</p>}
            {settings.email && <p>{settings.email}</p>}
          </div>
        </div>

        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wide opacity-70">
            Policies
          </h3>
          <ul className="mt-3 space-y-2 text-sm">
            {policyLinks.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className="opacity-80 hover:opacity-100">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wide opacity-70">
            Follow us
          </h3>
          <ul className="mt-3 space-y-2 text-sm">
            {settings.instagramUrl && (
              <li>
                <a
                  href={settings.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="opacity-80 hover:opacity-100"
                >
                  Instagram
                </a>
              </li>
            )}
            {settings.facebookUrl && (
              <li>
                <a
                  href={settings.facebookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="opacity-80 hover:opacity-100"
                >
                  Facebook
                </a>
              </li>
            )}
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10 px-4 py-4 text-center text-xs opacity-70 sm:px-6">
        {settings.fssaiNumber && (
          <p className="mb-1">FSSAI Lic. No. {settings.fssaiNumber}</p>
        )}
        <p>
          © {year} {settings.brandName}. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
