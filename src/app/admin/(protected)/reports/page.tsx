import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ComingSoon } from "@/components/admin/coming-soon";
import { AuthError, requireCapability } from "@/lib/auth/require-role";

export const metadata: Metadata = { title: "Reports" };

export default async function AdminReportsPage() {
  try {
    await requireCapability("reports.view");
  } catch (error) {
    if (error instanceof AuthError) redirect("/admin/login");
    throw error;
  }
  return <ComingSoon title="Reports" milestone="Milestone 8 (owner-selected extras)" />;
}
