import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ComingSoon } from "@/components/admin/coming-soon";
import { AuthError, requireCapability } from "@/lib/auth/require-role";

export const metadata: Metadata = { title: "Pickup settings" };

export default async function AdminPickupSettingsPage() {
  try {
    await requireCapability("pickup.manageSettings");
  } catch (error) {
    if (error instanceof AuthError) redirect("/admin/login");
    throw error;
  }
  return (
    <ComingSoon
      title="Pickup settings"
      milestone="Milestone 7 (Orders, pickup, QR, email)"
    />
  );
}
