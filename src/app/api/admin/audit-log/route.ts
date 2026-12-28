import { NextResponse } from "next/server";
import { apiError } from "@/lib/api-error";
import { AuthError, requireCapability } from "@/lib/auth/require-role";
import { listAuditLog } from "@/services/admin/audit-log.service";

export async function GET(request: Request) {
  try {
    await requireCapability("users.manage");
  } catch (error) {
    if (error instanceof AuthError)
      return apiError(error.status, "UNAUTHORIZED", error.message);
    throw error;
  }

  const params = new URL(request.url).searchParams;
  const entries = await listAuditLog({
    adminId: params.get("adminId") ?? undefined,
    entityType: params.get("entityType") ?? undefined,
    search: params.get("search") ?? undefined,
    dateFrom: params.get("dateFrom") ?? undefined,
    dateTo: params.get("dateTo") ?? undefined,
  });
  return NextResponse.json({ entries });
}
