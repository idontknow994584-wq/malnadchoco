import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/api-error";
import { isTrustedOrigin } from "@/lib/csrf";
import { AuthError, requireCapability } from "@/lib/auth/require-role";
import { writeAuditLog } from "@/lib/auth/audit";
import { adjustStock, InventoryError } from "@/services/admin/inventory.service";

const bodySchema = z.object({
  delta: z
    .number()
    .int()
    .refine((n) => n !== 0, "Delta can't be zero"),
  note: z.string().min(1, "A reason is required"),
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
      parsed.error.issues[0]?.message ?? "Invalid adjustment.",
    );
  }

  try {
    await adjustStock(variantId, parsed.data.delta, parsed.data.note, session.adminId);
  } catch (error) {
    if (error instanceof InventoryError) {
      return apiError(400, error.code, error.message);
    }
    throw error;
  }

  await writeAuditLog({
    adminId: session.adminId,
    action: "inventory.adjust",
    entityType: "ProductVariant",
    entityId: variantId,
    metadata: { delta: parsed.data.delta, note: parsed.data.note },
  });

  return NextResponse.json({ ok: true });
}
