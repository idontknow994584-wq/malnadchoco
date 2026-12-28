import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ComingSoon } from "@/components/admin/coming-soon";
import { AuthError, requireCapability } from "@/lib/auth/require-role";

export const metadata: Metadata = { title: "Banners & content" };

export default async function AdminBannersPage() {
  try {
    await requireCapability("content.manage");
  } catch (error) {
    if (error instanceof AuthError) redirect("/admin/login");
    throw error;
  }
  return (
    <ComingSoon
      title="Banners & content"
      milestone="Milestone 8 (owner-selected extras)"
    />
  );
}
