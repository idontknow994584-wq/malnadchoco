import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/api-error";
import { isTrustedOrigin } from "@/lib/csrf";
import { AuthError, requireCapability } from "@/lib/auth/require-role";
import { writeAuditLog } from "@/lib/auth/audit";
import { deleteBanner, updateBanner } from "@/services/admin/banner.service";

const updateSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  subtitle: z.string().max(500).nullable().optional(),
  imageUrl: z.string().url().nullable().optional(),
  linkUrl: z.string().url().nullable().optional(),
  placement: z.enum(["HERO", "ANNOUNCEMENT", "PROMO"]).optional(),
  startsAt: z.string().datetime().nullable().optional(),
  endsAt: z.string().datetime().nullable().optional(),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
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
    session = await requireCapability("content.manage");
  } catch (error) {
    if (error instanceof AuthError)
      return apiError(error.status, "UNAUTHORIZED", error.message);
    throw error;
  }

  const { id } = await params;
  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Invalid banner update.");
  }

  const { startsAt, endsAt, ...rest } = parsed.data;
  const banner = await updateBanner(id, {
    ...rest,
    ...(startsAt !== undefined ? { startsAt: startsAt ? new Date(startsAt) : null } : {}),
    ...(endsAt !== undefined ? { endsAt: endsAt ? new Date(endsAt) : null } : {}),
  });
  await writeAuditLog({
    adminId: session.adminId,
    action: "banner.update",
    entityType: "Banner",
    entityId: id,
    metadata: parsed.data,
  });
  return NextResponse.json({ banner });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let session;
  try {
    session = await requireCapability("content.manage");
  } catch (error) {
    if (error instanceof AuthError)
      return apiError(error.status, "UNAUTHORIZED", error.message);
    throw error;
  }

  const { id } = await params;
  await deleteBanner(id);
  await writeAuditLog({
    adminId: session.adminId,
    action: "banner.delete",
    entityType: "Banner",
    entityId: id,
  });
  return NextResponse.json({ ok: true });
}
