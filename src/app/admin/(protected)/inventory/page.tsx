import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { InventoryTable } from "@/components/admin/inventory-table";
import { AuthError, requireCapability } from "@/lib/auth/require-role";
import { listInventory } from "@/services/admin/inventory.service";

export const metadata: Metadata = { title: "Inventory" };

export default async function AdminInventoryPage() {
  try {
    await requireCapability("inventory.view");
  } catch (error) {
    if (error instanceof AuthError) redirect("/admin/login");
    throw error;
  }

  const variants = await listInventory({});

  return (
    <div>
      <h1 className="mb-6 font-[family-name:var(--font-heading)] text-2xl font-semibold text-[var(--color-ink-text)]">
        Inventory
      </h1>
      <div className="rounded-[var(--radius-brand)] bg-white p-4 shadow-[var(--shadow-brand)]">
        <InventoryTable variants={variants} />
      </div>
    </div>
  );
}
