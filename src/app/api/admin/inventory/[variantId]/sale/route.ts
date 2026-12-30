import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/api-error";
import { isTrustedOrigin } from "@/lib/csrf";
import { AuthError, requireCapability } from "@/lib/auth/require-role";
import { writeAuditLog } from "@/lib/auth/audit";
import { recordSale, InventoryError } from "@/services/admin/inventory.service";

const bodySchema = z.object({
  quantity: z.number().int().positive(),
  note: z.string().max(500).optional(),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ variantId: string }> },
) {
  if (!isTrustedOrigin(request)) {
    return apiError(403, "FORBIDDEN_ORIGIN", "Request origin not allowed.");
  }
  let session;
  try {
    session = await requireCapability("inventory.adjust");
  } catch (error) {
    if (error instanceof AuthError)
      return apiError(error.status, "UNAUTHORIZED", error.message);
    throw error;
  }

  const { variantId } = await params;
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid sale.",
    );
  }

  try {
    await recordSale(
      variantId,
      parsed.data.quantity,
      parsed.data.note?.trim() || "In-person sale",
      session.adminId,
    );
  } catch (error) {
    if (error instanceof InventoryError) {
      return apiError(400, error.code, error.message);
    }
    throw error;
  }

  await writeAuditLog({
    adminId: session.adminId,
    action: "inventory.sale",
    entityType: "ProductVariant",
    entityId: variantId,
    metadata: { quantity: parsed.data.quantity, note: parsed.data.note },
  });

  return NextResponse.json({ ok: true });
}
