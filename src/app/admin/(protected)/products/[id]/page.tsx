import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ProductForm } from "@/components/admin/product-form";
import { AuthError, requireCapability } from "@/lib/auth/require-role";
import { listCategories } from "@/services/admin/category.service";
import { getProductAdmin } from "@/services/admin/product.service";

export const metadata: Metadata = { title: "Edit Product" };

export default async function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  try {
    await requireCapability("products.manage");
  } catch (error) {
    if (error instanceof AuthError) redirect("/admin/login");
    throw error;
  }

  const { id } = await params;
  const [categories, product] = await Promise.all([
    listCategories(),
    getProductAdmin(id),
  ]);
  if (!product) notFound();

  return (
    <div>
      <h1 className="mb-6 font-[family-name:var(--font-heading)] text-2xl font-semibold text-[var(--color-ink-text)]">
        Edit {product.name}
      </h1>
      <ProductForm categories={categories} product={product} />
    </div>
  );
}
