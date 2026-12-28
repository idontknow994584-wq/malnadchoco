import { NextResponse } from "next/server";
import { apiError } from "@/lib/api-error";
import { getOrderByAccessToken } from "@/services/order.service";

/** Build Spec Section 9.3: shows that one order only, via its access token. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  const order = await getOrderByAccessToken(token);
  if (!order) {
    return apiError(404, "NOT_FOUND", "Order not found.");
  }

  return NextResponse.json({
    orderNumber: order.orderNumber,
    orderStatus: order.orderStatus,
    paymentStatus: order.paymentStatus,
    totalPaise: order.totalPaise,
    pickupDate: order.pickupDateSnapshot,
    pickupStart: order.pickupStartSnapshot,
    pickupEnd: order.pickupEndSnapshot,
    reservationExpiresAt: order.reservationExpiresAt,
    items: order.items.map((item) => ({
      name: item.nameSnapshot,
      variant: item.variantSnapshot,
      quantity: item.quantity,
      lineTotalPaise: item.lineTotalPaise,
    })),
  });
}
