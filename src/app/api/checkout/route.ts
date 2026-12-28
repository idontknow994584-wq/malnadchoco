import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/api-error";
import { isTrustedOrigin } from "@/lib/csrf";
import { checkRateLimit } from "@/lib/rate-limit";
import { env } from "@/lib/env";
import { db } from "@/lib/db";
import { razorpayProvider } from "@/lib/payments/razorpay-provider";
import { getCurrentCart } from "@/services/cart.service";
import { getPublicSettings } from "@/services/content.service";
import { CheckoutError, createOrder } from "@/services/order.service";
import { releaseOrderImmediately } from "@/services/reservation.service";
import { notifyLowStock } from "@/services/notification.service";

const bodySchema = z.object({
  customer: z.object({
    name: z.string().min(1).max(200),
    email: z.string().email(),
    phone: z
      .string()
      .regex(/^(\+?91)?[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number"),
    notes: z.string().max(1000).optional(),
  }),
  pickup: z.object({
    locationId: z.string().uuid(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    startTime: z.string().regex(/^\d{2}:\d{2}$/),
  }),
});

/**
 * Build Spec Section 8.3 + 10.2 + 14.2. Runs the order-creation
 * transaction, then — outside that transaction — creates the Razorpay
 * order and a Payment(CREATED) row. If gateway creation fails, the
 * reservation is released immediately rather than waiting for the
 * 15-minute window.
 */
export async function POST(request: Request) {
  if (!isTrustedOrigin(request)) {
    return apiError(403, "FORBIDDEN_ORIGIN", "Request origin not allowed.");
  }
  const rateLimit = await checkRateLimit("checkout", request);
  if (!rateLimit.allowed) {
    return apiError(
      429,
      "RATE_LIMITED",
      "Too many checkout attempts. Please try again shortly.",
    );
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Invalid checkout details.", {
      body: parsed.error.message,
    });
  }

  const cart = await getCurrentCart();
  if (!cart) {
    return apiError(400, "EMPTY_CART", "Your cart is empty.");
  }

  const settings = await getPublicSettings();

  let result;
  try {
    result = await createOrder(cart.id, parsed.data.customer, parsed.data.pickup, {
      minimumOrderPaise: settings.minimumOrderPaise,
      maxQuantityPerLine: settings.maxQuantityPerLine,
      leadTimeHours: settings.pickupLeadTimeHours,
      bookingWindowDays: settings.pickupBookingWindowDays,
      reservationMinutes: settings.reservationMinutes,
    });
  } catch (error) {
    if (error instanceof CheckoutError) {
      return apiError(400, error.code, error.message, error.fields);
    }
    throw error;
  }

  try {
    const gatewayOrder = await razorpayProvider.createOrder({
      amountPaise: result.totalPaise,
      receipt: result.orderNumber,
      notes: { orderId: result.orderId },
    });

    await db.payment.create({
      data: {
        orderId: result.orderId,
        provider: "RAZORPAY",
        providerOrderId: gatewayOrder.providerOrderId,
        amountPaise: result.totalPaise,
        currency: "INR",
        status: "CREATED",
        attemptNumber: 1,
      },
    });

    for (const variantId of result.lowStockVariantIds) {
      notifyLowStock(variantId).catch((error: unknown) => {
        console.error("notifyLowStock failed", error);
      });
    }

    return NextResponse.json({
      orderNumber: result.orderNumber,
      accessToken: result.accessToken,
      totalPaise: result.totalPaise,
      reservationExpiresAt: result.reservationExpiresAt,
      razorpayOrderId: gatewayOrder.providerOrderId,
      keyId: env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
      prefill: {
        name: parsed.data.customer.name,
        email: parsed.data.customer.email,
        contact: parsed.data.customer.phone,
      },
    });
  } catch (error) {
    console.error("Razorpay order creation failed:", error);
    await releaseOrderImmediately(
      result.orderId,
      "Payment gateway order creation failed",
    );
    return apiError(
      502,
      "GATEWAY_ERROR",
      "We couldn't start the payment. Please try again.",
    );
  }
}
