import type { Testimonial } from "@/services/content.service";

export function Testimonials({ testimonials }: { testimonials: Testimonial[] }) {
  if (testimonials.length === 0) return null;

  return (
    <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <h2 className="mb-6 text-center font-[family-name:var(--font-heading)] text-2xl font-semibold text-[var(--color-ink-text)]">
        What customers say
      </h2>
      <div className="grid gap-4 sm:grid-cols-3">
        {testimonials.map((t) => (
          <blockquote
            key={t.author}
            className="rounded-[var(--radius-brand)] bg-white p-6 shadow-[var(--shadow-brand)]"
          >
            <p className="text-sm italic text-[var(--color-ink-text)]/80">
              &ldquo;{t.quote}&rdquo;
            </p>
            <footer className="mt-3 text-sm font-medium text-[var(--color-cocoa-dark)]">
              {t.author}
            </footer>
          </blockquote>
        ))}
      </div>
    </section>
  );
}
