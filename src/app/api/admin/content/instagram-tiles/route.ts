import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/api-error";
import { isTrustedOrigin } from "@/lib/csrf";
import { AuthError, requireCapability } from "@/lib/auth/require-role";
import { writeAuditLog } from "@/lib/auth/audit";
import { setInstagramTiles } from "@/services/admin/content.service";
import { getInstagramTiles } from "@/services/content.service";

const bodySchema = z.object({
  tiles: z.array(
    z.object({
      imageUrl: z.string().url(),
      linkUrl: z.string().url(),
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
  const tiles = await getInstagramTiles();
  return NextResponse.json({ tiles });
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
    return apiError(400, "VALIDATION_ERROR", "Invalid Instagram tiles.");
  }

  await setInstagramTiles(parsed.data.tiles);
  await writeAuditLog({
    adminId: session.adminId,
    action: "instagramTiles.update",
    entityType: "Setting",
    entityId: "instagram_tiles",
    metadata: { count: parsed.data.tiles.length },
  });
  return NextResponse.json({ tiles: parsed.data.tiles });
}
