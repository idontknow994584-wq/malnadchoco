import { LinkButton } from "@/components/ui/button";
import type { Banner } from "@prisma/client";

export function Hero({ banner }: { banner: Banner | null }) {
  return (
    <section className="relative overflow-hidden bg-[var(--color-cocoa-dark)] text-[var(--color-cream-bg)]">
      <div className="mx-auto flex max-w-6xl flex-col items-start gap-5 px-4 py-20 sm:px-6 md:py-28">
        <h1 className="max-w-2xl font-[family-name:var(--font-heading)] text-4xl font-semibold leading-tight sm:text-5xl">
          {banner?.title ?? "Handmade chocolates, made fresh for pickup"}
        </h1>
        {banner?.subtitle && (
          <p className="max-w-xl text-lg opacity-85">{banner.subtitle}</p>
        )}
        <LinkButton href="/products" size="lg" className="mt-2">
          Shop Now
        </LinkButton>
      </div>
    </section>
  );
}
