import { NextResponse } from "next/server";
import { apiError } from "@/lib/api-error";
import { AuthError, requireCapability } from "@/lib/auth/require-role";
import { listInventory } from "@/services/admin/inventory.service";

export async function GET(request: Request) {
  try {
    await requireCapability("inventory.view");
  } catch (error) {
    if (error instanceof AuthError)
      return apiError(error.status, "UNAUTHORIZED", error.message);
    throw error;
  }
  const lowStockOnly = new URL(request.url).searchParams.get("lowStockOnly") === "true";
  const variants = await listInventory({ lowStockOnly });
  return NextResponse.json({ variants });
}
