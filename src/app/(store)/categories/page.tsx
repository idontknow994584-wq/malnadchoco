import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { getActiveCategories } from "@/services/catalog.service";

export const metadata: Metadata = {
  title: "Categories",
  description: "Browse chocolates by category.",
};

export default async function CategoriesPage() {
  const categories = await getActiveCategories();

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <h1 className="mb-6 font-[family-name:var(--font-heading)] text-3xl font-semibold text-[var(--color-ink-text)]">
        Categories
      </h1>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
        {categories.map((category) => (
          <Link
            key={category.id}
            href={`/categories/${category.slug}`}
            className="group flex flex-col items-center gap-2 rounded-[var(--radius-brand)] bg-white p-4 text-center shadow-[var(--shadow-brand)] transition-transform hover:-translate-y-1"
          >
            <div className="relative h-24 w-24 overflow-hidden rounded-full bg-[var(--color-cream-bg)]">
              {category.imageUrl && (
                <Image
                  src={category.imageUrl}
                  alt={category.name}
                  fill
                  className="object-cover"
                />
              )}
            </div>
            <span className="font-medium text-[var(--color-ink-text)]">
              {category.name}
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
