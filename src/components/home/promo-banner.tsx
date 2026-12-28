import Link from "next/link";
import type { Banner } from "@prisma/client";

export function PromoBanner({ banner }: { banner: Banner | null }) {
  if (!banner) return null;

  const content = (
    <div className="rounded-[var(--radius-brand)] bg-[var(--color-gold-accent)]/20 px-6 py-8 text-center">
      <h3 className="font-[family-name:var(--font-heading)] text-xl font-semibold text-[var(--color-cocoa-dark)]">
        {banner.title}
      </h3>
      {banner.subtitle && (
        <p className="mt-2 text-sm text-[var(--color-ink-text)]/80">{banner.subtitle}</p>
      )}
    </div>
  );

  return (
    <section className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      {banner.linkUrl ? <Link href={banner.linkUrl}>{content}</Link> : content}
    </section>
  );
}
