import { NextResponse } from "next/server";
import { apiError } from "@/lib/api-error";
import { AuthError, requireCapability } from "@/lib/auth/require-role";
import { getInventoryHistory } from "@/services/admin/inventory.service";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ variantId: string }> },
) {
  try {
    await requireCapability("inventory.view");
  } catch (error) {
    if (error instanceof AuthError)
      return apiError(error.status, "UNAUTHORIZED", error.message);
    throw error;
  }
  const { variantId } = await params;
  const movements = await getInventoryHistory(variantId);
  return NextResponse.json({ movements });
}
