import { NextResponse } from "next/server";
import type { OrderStatus } from "@prisma/client";
import { apiError } from "@/lib/api-error";
import { AuthError, requireCapability } from "@/lib/auth/require-role";
import { listOrders } from "@/services/admin/order.service";

export async function GET(request: Request) {
  try {
    await requireCapability("orders.view");
  } catch (error) {
    if (error instanceof AuthError)
      return apiError(error.status, "UNAUTHORIZED", error.message);
    throw error;
  }

  const params = new URL(request.url).searchParams;
  const orders = await listOrders({
    status: (params.get("status") as OrderStatus | null) ?? undefined,
    search: params.get("search") ?? undefined,
    dateFrom: params.get("dateFrom") ?? undefined,
    dateTo: params.get("dateTo") ?? undefined,
  });
  return NextResponse.json({ orders });
}
