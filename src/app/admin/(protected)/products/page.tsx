import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { LinkButton } from "@/components/ui/button";
import { formatPaise } from "@/lib/money";
import { AuthError, requireCapability } from "@/lib/auth/require-role";
import { listProductsAdmin } from "@/services/admin/product.service";

export const metadata: Metadata = { title: "Products" };

export default async function AdminProductsPage() {
  try {
    await requireCapability("products.manage");
  } catch (error) {
    if (error instanceof AuthError) redirect("/admin/login");
    throw error;
  }

  const products = await listProductsAdmin({});

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="font-[family-name:var(--font-heading)] text-2xl font-semibold text-[var(--color-ink-text)]">
          Products
        </h1>
        <div className="flex gap-2">
          <LinkButton href="/api/admin/products/export" variant="secondary">
            Export CSV
          </LinkButton>
          <LinkButton href="/admin/products/import" variant="secondary">
            Import CSV
          </LinkButton>
          <LinkButton href="/admin/products/new">New product</LinkButton>
        </div>
      </div>

      <div className="overflow-x-auto rounded-[var(--radius-brand)] bg-white shadow-[var(--shadow-brand)]">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[var(--color-cocoa-dark)]/10 text-left text-xs uppercase text-[var(--color-ink-text)]/50">
              <th className="p-3">Name</th>
              <th className="p-3">Category</th>
              <th className="p-3">Price range</th>
              <th className="p-3">Status</th>
              <th className="p-3"></th>
            </tr>
          </thead>
          <tbody>
            {products.map((product) => {
              const prices = product.variants.map((v) => v.pricePaise);
              return (
                <tr
                  key={product.id}
                  className="border-b border-[var(--color-cocoa-dark)]/5"
                >
                  <td className="p-3">{product.name}</td>
                  <td className="p-3 text-[var(--color-ink-text)]/60">
                    {product.category.name}
                  </td>
                  <td className="p-3">
                    {prices.length > 0
                      ? `${formatPaise(Math.min(...prices))} – ${formatPaise(Math.max(...prices))}`
                      : "—"}
                  </td>
                  <td className="p-3">
                    <Badge tone={product.isActive ? "success" : "neutral"}>
                      {product.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </td>
                  <td className="p-3 text-right">
                    <Link
                      href={`/admin/products/${product.id}`}
                      className="text-xs underline underline-offset-4"
                    >
                      Edit
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
