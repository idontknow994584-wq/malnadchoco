import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthError, requireCapability } from "@/lib/auth/require-role";
import { listAdminUsers } from "@/services/admin/users.service";
import { listAuditLog } from "@/services/admin/audit-log.service";
import { UsersManager } from "@/components/admin/users-manager";
import { AuditLogViewer } from "@/components/admin/audit-log-viewer";

export const metadata: Metadata = { title: "Users & audit log" };

export default async function AdminUsersPage() {
  let session;
  try {
    session = await requireCapability("users.manage");
  } catch (error) {
    if (error instanceof AuthError) redirect("/admin/login");
    throw error;
  }

  const [users, auditEntries] = await Promise.all([listAdminUsers(), listAuditLog({})]);

  return (
    <div className="space-y-10">
      <section>
        <h1 className="mb-6 text-2xl font-semibold text-[var(--color-cocoa-dark)]">
          Admin users
        </h1>
        <UsersManager
          users={users.map((u) => ({
            id: u.id,
            name: u.name,
            email: u.email,
            role: u.role,
            isActive: u.isActive,
            lockedUntil: u.lockedUntil?.toISOString() ?? null,
            createdAt: u.createdAt.toISOString(),
          }))}
          currentAdminId={session.adminId}
        />
      </section>

      <section>
        <h2 className="mb-6 text-2xl font-semibold text-[var(--color-cocoa-dark)]">
          Audit log
        </h2>
        <AuditLogViewer
          initialEntries={auditEntries.map((e) => ({
            id: e.id,
            action: e.action,
            entityType: e.entityType,
            entityId: e.entityId,
            metadata: e.metadata,
            createdAt: e.createdAt.toISOString(),
            admin: e.admin,
          }))}
        />
      </section>
    </div>
  );
}
