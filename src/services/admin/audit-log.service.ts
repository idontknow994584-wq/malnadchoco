import { db } from "@/lib/db";

export interface AuditLogFilters {
  adminId?: string;
  entityType?: string;
  search?: string;
  dateFrom?: string;
  dateTo?: string;
}

/** Build Spec Section 9.4: a read-only, filterable view of every sensitive admin action. */
export async function listAuditLog(filters: AuditLogFilters) {
  return db.auditLog.findMany({
    where: {
      adminId: filters.adminId,
      entityType: filters.entityType,
      ...(filters.search
        ? { action: { contains: filters.search, mode: "insensitive" } }
        : {}),
      ...(filters.dateFrom || filters.dateTo
        ? {
            createdAt: {
              ...(filters.dateFrom ? { gte: new Date(filters.dateFrom) } : {}),
              ...(filters.dateTo
                ? { lte: new Date(`${filters.dateTo}T23:59:59.999Z`) }
                : {}),
            },
          }
        : {}),
    },
    include: { admin: { select: { id: true, name: true, email: true } } },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
}
