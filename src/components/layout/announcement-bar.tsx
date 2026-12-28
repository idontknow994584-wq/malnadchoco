import Link from "next/link";
import type { Banner } from "@prisma/client";

export function AnnouncementBar({ banner }: { banner: Banner | null }) {
  if (!banner) return null;

  const content = (
    <p className="mx-auto max-w-6xl px-4 text-center text-sm font-medium sm:px-6">
      {banner.title}
    </p>
  );

  return (
    <div className="bg-[var(--color-gold-accent)] py-2 text-[var(--color-cocoa-dark)]">
      {banner.linkUrl ? <Link href={banner.linkUrl}>{content}</Link> : content}
    </div>
  );
}
