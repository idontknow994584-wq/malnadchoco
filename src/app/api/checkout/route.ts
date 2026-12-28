import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/api-error";
import { isTrustedOrigin } from "@/lib/csrf";
import { getCurrentCart } from "@/services/cart.service";
import { getPublicSettings } from "@/services/content.service";
import { CheckoutError, createOrder } from "@/services/order.service";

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
 * Build Spec Section 8.3 + 10.2. Runs the order-creation transaction and
 * returns order identifiers. No payment gateway call here yet — Razorpay
 * order creation is Milestone 6; this just gets the customer to "the pay
 * step" with stock and slot genuinely reserved, per the Milestone 4 scope.
 */
export async function POST(request: Request) {
  if (!isTrustedOrigin(request)) {
    return apiError(403, "FORBIDDEN_ORIGIN", "Request origin not allowed.");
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

  try {
    const result = await createOrder(cart.id, parsed.data.customer, parsed.data.pickup, {
      minimumOrderPaise: settings.minimumOrderPaise,
      maxQuantityPerLine: settings.maxQuantityPerLine,
      leadTimeHours: settings.pickupLeadTimeHours,
      bookingWindowDays: settings.pickupBookingWindowDays,
      reservationMinutes: settings.reservationMinutes,
    });

    return NextResponse.json({
      orderNumber: result.orderNumber,
      accessToken: result.accessToken,
      totalPaise: result.totalPaise,
      reservationExpiresAt: result.reservationExpiresAt,
      // Razorpay fields arrive in Milestone 6:
      razorpayOrderId: null,
      keyId: null,
    });
  } catch (error) {
    if (error instanceof CheckoutError) {
      return apiError(400, error.code, error.message, error.fields);
    }
    throw error;
  }
}
