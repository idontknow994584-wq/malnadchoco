import Image from "next/image";
import type { InstagramTile } from "@/services/content.service";

export function InstagramTiles({
  tiles,
  instagramUrl,
}: {
  tiles: InstagramTile[];
  instagramUrl: string | null;
}) {
  if (tiles.length === 0) return null;

  return (
    <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <h2 className="mb-6 text-center font-[family-name:var(--font-heading)] text-2xl font-semibold text-[var(--color-ink-text)]">
        Follow us {instagramUrl ? "on Instagram" : ""}
      </h2>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {tiles.map((tile) => (
          <a
            key={tile.imageUrl}
            href={tile.linkUrl || instagramUrl || "#"}
            target="_blank"
            rel="noopener noreferrer"
            className="relative aspect-square overflow-hidden rounded-[var(--radius-brand)]"
          >
            <Image src={tile.imageUrl} alt="" fill className="object-cover" />
          </a>
        ))}
      </div>
    </section>
  );
}
