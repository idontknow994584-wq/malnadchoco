import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/api-error";
import { isTrustedOrigin } from "@/lib/csrf";
import { AuthError, requireCapability } from "@/lib/auth/require-role";
import { writeAuditLog } from "@/lib/auth/audit";
import { getPublicSettings } from "@/services/content.service";
import { updateSettings } from "@/services/admin/settings.service";

const bodySchema = z.object({
  brandName: z.string().min(1).max(200).optional(),
  logoUrl: z
    .string()
    .max(500)
    .refine((v) => v.startsWith("/") || z.string().url().safeParse(v).success, {
      message: "Must be a root-relative path (e.g. /brand/logo.png) or an absolute URL.",
    })
    .nullable()
    .optional(),
  tagline: z.string().max(300).nullable().optional(),
  address: z.string().max(500).nullable().optional(),
  phone: z.string().max(30).nullable().optional(),
  whatsappNumber: z.string().max(30).nullable().optional(),
  email: z.string().email().nullable().optional(),
  instagramUrl: z.string().url().nullable().optional(),
  facebookUrl: z.string().url().nullable().optional(),
  fssaiNumber: z.string().max(50).nullable().optional(),
  gstin: z.string().max(20).nullable().optional(),
  gstEnabled: z.boolean().optional(),
  allergenNotice: z.string().max(2000).optional(),
  minimumOrderPaise: z.number().int().min(0).optional(),
  maxQuantityPerLine: z.number().int().min(1).max(999).optional(),
  maintenanceMode: z.boolean().optional(),
  pickupLeadTimeHours: z.number().int().min(0).max(168).optional(),
  pickupBookingWindowDays: z.number().int().min(1).max(90).optional(),
  reservationMinutes: z.number().int().min(1).max(120).optional(),
  emailToggles: z.record(z.string(), z.boolean()).optional(),
});

export async function GET() {
  try {
    await requireCapability("settings.manage");
  } catch (error) {
    if (error instanceof AuthError)
      return apiError(error.status, "UNAUTHORIZED", error.message);
    throw error;
  }
  return NextResponse.json({ settings: await getPublicSettings() });
}

export async function PATCH(request: Request) {
  if (!isTrustedOrigin(request)) {
    return apiError(403, "FORBIDDEN_ORIGIN", "Request origin not allowed.");
  }
  let session;
  try {
    session = await requireCapability("settings.manage");
  } catch (error) {
    if (error instanceof AuthError)
      return apiError(error.status, "UNAUTHORIZED", error.message);
    throw error;
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Invalid settings payload.", {
      body: parsed.error.message,
    });
  }

  await updateSettings(parsed.data);
  await writeAuditLog({
    adminId: session.adminId,
    action: "settings.update",
    entityType: "Setting",
    metadata: parsed.data,
  });

  return NextResponse.json({ settings: await getPublicSettings() });
}
