import { db } from "@/lib/db";

/** Build Spec Section 9.4: audit-log sensitive admin actions. */
export async function writeAuditLog(params: {
  adminId: string;
  action: string;
  entityType: string;
  entityId?: string;
  metadata?: Record<string, unknown>;
  ip?: string | null;
}) {
  await db.auditLog.create({
    data: {
      adminId: params.adminId,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId,
      metadata: params.metadata as never,
      ip: params.ip ?? undefined,
    },
  });
}
