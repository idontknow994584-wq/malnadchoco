import { db } from "@/lib/db";
import type { Prisma } from "@prisma/client";
import type { Testimonial, InstagramTile } from "@/services/content.service";

export const CONTENT_PAGE_SLUGS = [
  "about",
  "terms",
  "privacy-policy",
  "refund-policy",
  "cancellation-policy",
] as const;
export type ContentPageSlug = (typeof CONTENT_PAGE_SLUGS)[number];

export async function listContentPagesAdmin() {
  const rows = await db.contentPage.findMany({
    where: { slug: { in: [...CONTENT_PAGE_SLUGS] } },
  });
  const map = new Map(rows.map((row) => [row.slug, row]));
  return CONTENT_PAGE_SLUGS.map(
    (slug) =>
      map.get(slug) ?? {
        slug,
        title: "",
        bodyMarkdown: "",
        createdAt: null,
        updatedAt: null,
      },
  );
}

export async function upsertContentPage(
  slug: ContentPageSlug,
  title: string,
  bodyMarkdown: string,
) {
  return db.contentPage.upsert({
    where: { slug },
    create: { slug, title, bodyMarkdown },
    update: { title, bodyMarkdown },
  });
}

export async function setTestimonials(testimonials: Testimonial[]) {
  const valueJson = testimonials as unknown as Prisma.InputJsonValue;
  return db.setting.upsert({
    where: { key: "testimonials" },
    create: { key: "testimonials", valueJson },
    update: { valueJson },
  });
}

export async function setInstagramTiles(tiles: InstagramTile[]) {
  const valueJson = tiles as unknown as Prisma.InputJsonValue;
  return db.setting.upsert({
    where: { key: "instagram_tiles" },
    create: { key: "instagram_tiles", valueJson },
    update: { valueJson },
  });
}
