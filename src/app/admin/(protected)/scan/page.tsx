import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ComingSoon } from "@/components/admin/coming-soon";
import { AuthError, requireCapability } from "@/lib/auth/require-role";

export const metadata: Metadata = { title: "Scan pickup" };

export default async function AdminScanPage() {
  try {
    await requireCapability("orders.updateStatus");
  } catch (error) {
    if (error instanceof AuthError) redirect("/admin/login");
    throw error;
  }
  return (
    <ComingSoon title="Scan pickup" milestone="Milestone 7 (Orders, pickup, QR, email)" />
  );
}
