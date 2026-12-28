import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ComingSoon } from "@/components/admin/coming-soon";
import { AuthError, requireCapability } from "@/lib/auth/require-role";

export const metadata: Metadata = { title: "Orders" };

export default async function AdminOrdersPage() {
  try {
    await requireCapability("orders.view");
  } catch (error) {
    if (error instanceof AuthError) redirect("/admin/login");
    throw error;
  }
  return (
    <ComingSoon title="Orders" milestone="Milestone 7 (Orders, pickup, QR, email)" />
  );
}
