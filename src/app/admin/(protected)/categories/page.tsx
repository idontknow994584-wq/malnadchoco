import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CategoryManager } from "@/components/admin/category-manager";
import { AuthError, requireCapability } from "@/lib/auth/require-role";
import { listCategories } from "@/services/admin/category.service";

export const metadata: Metadata = { title: "Categories" };

export default async function AdminCategoriesPage() {
  try {
    await requireCapability("products.manage");
  } catch (error) {
    if (error instanceof AuthError) redirect("/admin/login");
    throw error;
  }

  const categories = await listCategories();

  return (
    <div>
      <h1 className="mb-6 font-[family-name:var(--font-heading)] text-2xl font-semibold text-[var(--color-ink-text)]">
        Categories
      </h1>
      <CategoryManager categories={categories} />
    </div>
  );
}
