import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthError, requireCapability } from "@/lib/auth/require-role";
import { ScanForm } from "@/components/admin/scan-form";

export const metadata: Metadata = { title: "Scan pickup" };

export default async function AdminScanPage() {
  let session;
  try {
    session = await requireCapability("orders.updateStatus");
  } catch (error) {
    if (error instanceof AuthError) redirect("/admin/login");
    throw error;
  }

  return (
    <div className="mx-auto max-w-lg">
      <h1 className="mb-6 text-2xl font-semibold text-[var(--color-cocoa-dark)]">
        Scan pickup
      </h1>
      <ScanForm isOwner={session.role === "OWNER"} />
    </div>
  );
}
