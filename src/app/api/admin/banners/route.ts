import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/api-error";
import { isTrustedOrigin } from "@/lib/csrf";
import { AuthError, requireCapability } from "@/lib/auth/require-role";
import { writeAuditLog } from "@/lib/auth/audit";
import { createBanner, listBannersAdmin } from "@/services/admin/banner.service";

const createSchema = z.object({
  title: z.string().min(1).max(200),
  subtitle: z.string().max(500).nullable().optional(),
  imageUrl: z.string().url().nullable().optional(),
  linkUrl: z.string().url().nullable().optional(),
  placement: z.enum(["HERO", "ANNOUNCEMENT", "PROMO"]),
  startsAt: z.string().datetime().nullable().optional(),
  endsAt: z.string().datetime().nullable().optional(),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
});

export async function GET() {
  try {
    await requireCapability("content.manage");
  } catch (error) {
    if (error instanceof AuthError)
      return apiError(error.status, "UNAUTHORIZED", error.message);
    throw error;
  }
  const banners = await listBannersAdmin();
  return NextResponse.json({ banners });
}

export async function POST(request: Request) {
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

  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Invalid banner.");
  }

  const { startsAt, endsAt, ...rest } = parsed.data;
  const banner = await createBanner({
    ...rest,
    startsAt: startsAt ? new Date(startsAt) : null,
    endsAt: endsAt ? new Date(endsAt) : null,
  });
  await writeAuditLog({
    adminId: session.adminId,
    action: "banner.create",
    entityType: "Banner",
    entityId: banner.id,
    metadata: { title: banner.title, placement: banner.placement },
  });
  return NextResponse.json({ banner }, { status: 201 });
}
