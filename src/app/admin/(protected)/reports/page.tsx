import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthError, requireCapability } from "@/lib/auth/require-role";
import { ReportsView } from "@/components/admin/reports-view";

export const metadata: Metadata = { title: "Reports" };

export default async function AdminReportsPage() {
  try {
    await requireCapability("reports.view");
  } catch (error) {
    if (error instanceof AuthError) redirect("/admin/login");
    throw error;
  }
  return (
    <div>
      <h1 className="mb-4 text-xl font-semibold text-[var(--color-cocoa-dark)]">
        Reports
      </h1>
      <ReportsView />
    </div>
  );
}
