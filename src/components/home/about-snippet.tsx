import Link from "next/link";

export function AboutSnippet({
  brandName,
  tagline,
}: {
  brandName: string;
  tagline: string | null;
}) {
  return (
    <section className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6">
      <h2 className="font-[family-name:var(--font-heading)] text-2xl font-semibold text-[var(--color-ink-text)]">
        {tagline ?? `About ${brandName}`}
      </h2>
      <p className="mt-3 text-sm text-[var(--color-ink-text)]/70">
        Handmade chocolates, crafted in small batches and ready for pickup at our shop.
      </p>
      <Link
        href="/about"
        className="mt-4 inline-block text-sm font-medium text-[var(--color-cocoa-dark)] underline underline-offset-4"
      >
        Learn more about us
      </Link>
    </section>
  );
}
