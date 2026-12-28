import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/api-error";
import { isTrustedOrigin } from "@/lib/csrf";
import { AuthError, requireCapability } from "@/lib/auth/require-role";
import { writeAuditLog } from "@/lib/auth/audit";
import {
  createAdminUser,
  listAdminUsers,
  AdminUserError,
} from "@/services/admin/users.service";

const bodySchema = z.object({
  name: z.string().min(1).max(200),
  email: z.string().email(),
  role: z.enum(["STAFF", "MANAGER", "OWNER"]),
});

export async function GET() {
  try {
    await requireCapability("users.manage");
  } catch (error) {
    if (error instanceof AuthError)
      return apiError(error.status, "UNAUTHORIZED", error.message);
    throw error;
  }
  return NextResponse.json({ users: await listAdminUsers() });
}

export async function POST(request: Request) {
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

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Name, email and role are required.");
  }

  let result;
  try {
    result = await createAdminUser(parsed.data.name, parsed.data.email, parsed.data.role);
  } catch (error) {
    if (error instanceof AdminUserError) return apiError(400, error.code, error.message);
    throw error;
  }

  await writeAuditLog({
    adminId: session.adminId,
    action: "users.create",
    entityType: "AdminUser",
    entityId: result.id,
    metadata: { email: parsed.data.email, role: parsed.data.role },
  });

  return NextResponse.json(result, { status: 201 });
}
