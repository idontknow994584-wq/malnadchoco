import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/api-error";
import { isTrustedOrigin } from "@/lib/csrf";
import { AuthError, requireCapability } from "@/lib/auth/require-role";
import {
  lookupOrderByOrderNumber,
  lookupOrderByPickupToken,
  PickupScanError,
} from "@/services/pickup-scan.service";

const bodySchema = z.object({ input: z.string().min(1) });
const ORDER_NUMBER_PATTERN = /^[A-Z]+-\d{8}-\d{4}$/;

/**
 * Build Spec Section 15.3: scanning looks the order up for staff to
 * confirm — never auto-redeems. Accepts either a scanned QR payload (a
 * full /p/<token> URL or a bare token) or a typed order number, for staff
 * without a scannable QR handy.
 */
export async function POST(request: Request) {
  if (!isTrustedOrigin(request)) {
    return apiError(403, "FORBIDDEN_ORIGIN", "Request origin not allowed.");
  }
  try {
    await requireCapability("orders.updateStatus");
  } catch (error) {
    if (error instanceof AuthError)
      return apiError(error.status, "UNAUTHORIZED", error.message);
    throw error;
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "A QR code or order number is required.");
  }

  const raw = parsed.data.input.trim();
  const urlMatch = raw.match(/\/p\/([^/?#]+)/);
  const token = urlMatch ? urlMatch[1] : raw;

  try {
    const order = ORDER_NUMBER_PATTERN.test(raw)
      ? await lookupOrderByOrderNumber(raw)
      : await lookupOrderByPickupToken(token);

    return NextResponse.json({
      order: {
        id: order.id,
        orderNumber: order.orderNumber,
        customerName: order.customerName,
        orderStatus: order.orderStatus,
        pickupLocationName: order.pickupLocation.name,
        pickupDate: order.pickupDateSnapshot,
        pickupStart: order.pickupStartSnapshot,
        pickupEnd: order.pickupEndSnapshot,
        items: order.items.map((i) => ({
          name: i.nameSnapshot,
          variant: i.variantSnapshot,
          quantity: i.quantity,
        })),
        totalPaise: order.totalPaise,
      },
    });
  } catch (error) {
    if (error instanceof PickupScanError) {
      return apiError(404, error.code, error.message);
    }
    throw error;
  }
}
