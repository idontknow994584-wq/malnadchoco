import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/api-error";
import { isTrustedOrigin } from "@/lib/csrf";
import { AuthError, requireCapability } from "@/lib/auth/require-role";
import { writeAuditLog } from "@/lib/auth/audit";
import { setTestimonials } from "@/services/admin/content.service";
import { getTestimonials } from "@/services/content.service";

const bodySchema = z.object({
  testimonials: z.array(
    z.object({
      author: z.string().min(1).max(200),
      quote: z.string().min(1).max(2000),
    }),
  ),
});

export async function GET() {
  try {
    await requireCapability("content.manage");
  } catch (error) {
    if (error instanceof AuthError)
      return apiError(error.status, "UNAUTHORIZED", error.message);
    throw error;
  }
  const testimonials = await getTestimonials();
  return NextResponse.json({ testimonials });
}

export async function PUT(request: Request) {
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

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Invalid testimonials.");
  }

  await setTestimonials(parsed.data.testimonials);
  await writeAuditLog({
    adminId: session.adminId,
    action: "testimonials.update",
    entityType: "Setting",
    entityId: "testimonials",
    metadata: { count: parsed.data.testimonials.length },
  });
  return NextResponse.json({ testimonials: parsed.data.testimonials });
}
