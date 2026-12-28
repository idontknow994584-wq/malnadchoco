import Link from "next/link";
import Image from "next/image";
import type { Category } from "@prisma/client";

export function CategoryTiles({ categories }: { categories: Category[] }) {
  if (categories.length === 0) return null;

  return (
    <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <h2 className="mb-6 font-[family-name:var(--font-heading)] text-2xl font-semibold text-[var(--color-ink-text)]">
        Shop by category
      </h2>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-5">
        {categories.map((category) => (
          <Link
            key={category.id}
            href={`/categories/${category.slug}`}
            className="group flex flex-col items-center gap-2 rounded-[var(--radius-brand)] bg-white p-4 text-center shadow-[var(--shadow-brand)] transition-transform hover:-translate-y-1"
          >
            <div className="relative h-20 w-20 overflow-hidden rounded-full bg-[var(--color-cream-bg)]">
              {category.imageUrl && (
                <Image
                  src={category.imageUrl}
                  alt={category.name}
                  fill
                  className="object-cover"
                />
              )}
            </div>
            <span className="text-sm font-medium text-[var(--color-ink-text)]">
              {category.name}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
