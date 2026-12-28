import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CsvImportForm } from "@/components/admin/csv-import-form";
import { AuthError, requireCapability } from "@/lib/auth/require-role";

export const metadata: Metadata = { title: "Import Products" };

export default async function ProductImportPage() {
  try {
    await requireCapability("products.manage");
  } catch (error) {
    if (error instanceof AuthError) redirect("/admin/login");
    throw error;
  }

  return (
    <div>
      <h1 className="mb-6 font-[family-name:var(--font-heading)] text-2xl font-semibold text-[var(--color-ink-text)]">
        Import products from CSV
      </h1>
      <CsvImportForm />
    </div>
  );
}
