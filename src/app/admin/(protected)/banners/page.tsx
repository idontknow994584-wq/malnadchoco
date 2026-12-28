import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthError, requireCapability } from "@/lib/auth/require-role";
import { listBannersAdmin } from "@/services/admin/banner.service";
import { listContentPagesAdmin } from "@/services/admin/content.service";
import { getTestimonials, getInstagramTiles } from "@/services/content.service";
import { BannersManager } from "@/components/admin/banners-manager";
import { ContentPagesManager } from "@/components/admin/content-pages-manager";
import { TestimonialsManager } from "@/components/admin/testimonials-manager";
import { InstagramTilesManager } from "@/components/admin/instagram-tiles-manager";

export const metadata: Metadata = { title: "Banners & content" };

export default async function AdminBannersPage() {
  try {
    await requireCapability("content.manage");
  } catch (error) {
    if (error instanceof AuthError) redirect("/admin/login");
    throw error;
  }

  const [banners, pages, testimonials, instagramTiles] = await Promise.all([
    listBannersAdmin(),
    listContentPagesAdmin(),
    getTestimonials(),
    getInstagramTiles(),
  ]);

  return (
    <div className="flex flex-col gap-10">
      <section>
        <h2 className="mb-3 text-lg font-semibold text-[var(--color-cocoa-dark)]">
          Banners
        </h2>
        <BannersManager
          banners={banners.map((b) => ({
            ...b,
            startsAt: b.startsAt ? b.startsAt.toISOString() : null,
            endsAt: b.endsAt ? b.endsAt.toISOString() : null,
          }))}
        />
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold text-[var(--color-cocoa-dark)]">
          Content pages
        </h2>
        <ContentPagesManager
          pages={pages.map((p) => ({
            slug: p.slug,
            title: p.title,
            bodyMarkdown: p.bodyMarkdown,
          }))}
        />
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold text-[var(--color-cocoa-dark)]">
          Testimonials
        </h2>
        <TestimonialsManager testimonials={testimonials} />
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold text-[var(--color-cocoa-dark)]">
          Instagram tiles
        </h2>
        <InstagramTilesManager tiles={instagramTiles} />
      </section>
    </div>
  );
}
