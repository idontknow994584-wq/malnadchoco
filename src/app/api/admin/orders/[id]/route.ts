import { NextResponse } from "next/server";
import { apiError } from "@/lib/api-error";
import { AuthError, requireCapability } from "@/lib/auth/require-role";
import { getOrderDetail, OrderActionError } from "@/services/admin/order.service";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await requireCapability("orders.view");
  } catch (error) {
    if (error instanceof AuthError)
      return apiError(error.status, "UNAUTHORIZED", error.message);
    throw error;
  }

  const { id } = await params;
  try {
    const order = await getOrderDetail(id);
    return NextResponse.json({ order });
  } catch (error) {
    if (error instanceof OrderActionError)
      return apiError(404, error.code, error.message);
    throw error;
  }
}
