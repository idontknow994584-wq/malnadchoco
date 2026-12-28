import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/api-error";
import { isTrustedOrigin } from "@/lib/csrf";
import { env } from "@/lib/env";
import { db } from "@/lib/db";
import { razorpayProvider } from "@/lib/payments/razorpay-provider";
import { getOrderByAccessToken } from "@/services/order.service";

const bodySchema = z.object({ accessToken: z.string().min(1) });

/** Build Spec Section 14.4 "Customer retries": a new Payment attempt for the same, still-unexpired order. */
export async function POST(request: Request) {
  if (!isTrustedOrigin(request)) {
    return apiError(403, "FORBIDDEN_ORIGIN", "Request origin not allowed.");
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Missing access token.");
  }

  const order = await getOrderByAccessToken(parsed.data.accessToken);
  if (!order) return apiError(404, "NOT_FOUND", "Order not found.");

  if (order.orderStatus !== "PENDING_PAYMENT") {
    return apiError(400, "NOT_RETRYABLE", "This order can no longer be paid for.");
  }
  if (!order.reservationExpiresAt || order.reservationExpiresAt < new Date()) {
    return apiError(
      400,
      "RESERVATION_EXPIRED",
      "The reservation for this order has expired.",
    );
  }

  const lastPayment = await db.payment.findFirst({
    where: { orderId: order.id },
    orderBy: { attemptNumber: "desc" },
  });

  try {
    const gatewayOrder = await razorpayProvider.createOrder({
      amountPaise: order.totalPaise,
      receipt: `${order.orderNumber}-${(lastPayment?.attemptNumber ?? 0) + 1}`,
      notes: { orderId: order.id },
    });

    const payment = await db.payment.create({
      data: {
        orderId: order.id,
        provider: "RAZORPAY",
        providerOrderId: gatewayOrder.providerOrderId,
        amountPaise: order.totalPaise,
        currency: order.currency,
        status: "CREATED",
        attemptNumber: (lastPayment?.attemptNumber ?? 0) + 1,
      },
    });

    return NextResponse.json({
      razorpayOrderId: payment.providerOrderId,
      keyId: env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
      amountPaise: order.totalPaise,
    });
  } catch {
    return apiError(
      502,
      "GATEWAY_ERROR",
      "We couldn't start the payment. Please try again.",
    );
  }
}
