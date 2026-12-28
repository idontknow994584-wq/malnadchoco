import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/api-error";
import { isTrustedOrigin } from "@/lib/csrf";
import { AuthError, requireCapability } from "@/lib/auth/require-role";
import { writeAuditLog } from "@/lib/auth/audit";
import { updateAdminUser, AdminUserError } from "@/services/admin/users.service";

const bodySchema = z.object({
  role: z.enum(["STAFF", "MANAGER", "OWNER"]).optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!isTrustedOrigin(request)) {
    return apiError(403, "FORBIDDEN_ORIGIN", "Request origin not allowed.");
  }
  let session;
  try {
    session = await requireCapability("users.manage");
  } catch (error) {
    if (error instanceof AuthError)
      return apiError(error.status, "UNAUTHORIZED", error.message);
    throw error;
  }

  const { id } = await params;
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Invalid update payload.");
  }

  try {
    await updateAdminUser(id, session.adminId, parsed.data);
  } catch (error) {
    if (error instanceof AdminUserError) return apiError(400, error.code, error.message);
    throw error;
  }

  await writeAuditLog({
    adminId: session.adminId,
    action: "users.update",
    entityType: "AdminUser",
    entityId: id,
    metadata: parsed.data,
  });

  return NextResponse.json({ ok: true });
}
