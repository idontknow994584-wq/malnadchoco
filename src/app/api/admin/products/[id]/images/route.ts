import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/api-error";
import { isTrustedOrigin } from "@/lib/csrf";
import { AuthError, requireCapability } from "@/lib/auth/require-role";
import { writeAuditLog } from "@/lib/auth/audit";
import { setProductImages } from "@/services/admin/product.service";

const bodySchema = z.object({
  images: z
    .array(
      z.object({
        url: z.string().url(),
        publicId: z.string().min(1),
        altText: z.string().min(1, "Alt text is required for every image"),
        sortOrder: z.number().int(),
      }),
    )
    .max(8, "Up to 8 images per product"),
});

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!isTrustedOrigin(request)) {
    return apiError(403, "FORBIDDEN_ORIGIN", "Request origin not allowed.");
  }
  let session;
  try {
    session = await requireCapability("products.manage");
  } catch (error) {
    if (error instanceof AuthError)
      return apiError(error.status, "UNAUTHORIZED", error.message);
    throw error;
  }

  const { id } = await params;
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Invalid images.", {
      body: parsed.error.message,
    });
  }

  await setProductImages(id, parsed.data.images);
  await writeAuditLog({
    adminId: session.adminId,
    action: "product.images_update",
    entityType: "Product",
    entityId: id,
    metadata: { count: parsed.data.images.length },
  });
  return NextResponse.json({ ok: true });
}
