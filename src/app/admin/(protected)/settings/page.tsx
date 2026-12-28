import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ComingSoon } from "@/components/admin/coming-soon";
import { AuthError, requireCapability } from "@/lib/auth/require-role";

export const metadata: Metadata = { title: "Settings" };

export default async function AdminSettingsPage() {
  try {
    await requireCapability("settings.manage");
  } catch (error) {
    if (error instanceof AuthError) redirect("/admin/login");
    throw error;
  }
  return <ComingSoon title="Settings" milestone="Milestone 8 (owner-selected extras)" />;
}
