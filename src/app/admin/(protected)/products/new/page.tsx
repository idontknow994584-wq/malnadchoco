import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ProductForm } from "@/components/admin/product-form";
import { AuthError, requireCapability } from "@/lib/auth/require-role";
import { listCategories } from "@/services/admin/category.service";

export const metadata: Metadata = { title: "New Product" };

export default async function NewProductPage() {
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
        New product
      </h1>
      <ProductForm categories={categories} />
    </div>
  );
}
