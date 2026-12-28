import { redirect } from "next/navigation";
import { Sidebar } from "@/components/admin/sidebar";
import { getSession } from "@/lib/auth/session";

export const instant = false;

export default async function ProtectedAdminLayout({ children }: LayoutProps<"/admin">) {
  const session = await getSession();
  if (!session) {
    redirect("/admin/login");
  }

  return (
    <div className="flex min-h-screen bg-[var(--color-cream-bg)]">
      <Sidebar role={session.role} name={session.name} />
      <main className="flex-1 p-6 md:p-8">{children}</main>
    </div>
  );
}
