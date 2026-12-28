import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ComingSoon } from "@/components/admin/coming-soon";
import { AuthError, requireCapability } from "@/lib/auth/require-role";

export const metadata: Metadata = { title: "Users & audit log" };

export default async function AdminUsersPage() {
  try {
    await requireCapability("users.manage");
  } catch (error) {
    if (error instanceof AuthError) redirect("/admin/login");
    throw error;
  }
  return (
    <ComingSoon
      title="Users & audit log"
      milestone="Milestone 8 (owner-selected extras)"
    />
  );
}
