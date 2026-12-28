import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/api-error";
import { isTrustedOrigin } from "@/lib/csrf";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  addCartItem,
  CartError,
  getCartTotals,
  getOrCreateCart,
} from "@/services/cart.service";
import { getPublicSettings } from "@/services/content.service";

const bodySchema = z.object({
  variantId: z.string().uuid(),
  quantity: z.number().int().min(1),
});

export async function POST(request: Request) {
  if (!isTrustedOrigin(request)) {
    return apiError(403, "FORBIDDEN_ORIGIN", "Request origin not allowed.");
  }
  const rateLimit = await checkRateLimit("cart", request);
  if (!rateLimit.allowed) {
    return apiError(429, "RATE_LIMITED", "Too many requests. Please slow down.");
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Invalid request body.", {
      body: parsed.error.message,
    });
  }

  const settings = await getPublicSettings();
  const cart = await getOrCreateCart();

  try {
    await addCartItem(
      cart.id,
      parsed.data.variantId,
      parsed.data.quantity,
      settings.maxQuantityPerLine,
    );
  } catch (error) {
    if (error instanceof CartError) {
      return apiError(400, error.code, error.message);
    }
    throw error;
  }

  const totals = await getCartTotals(cart.id, settings.maxQuantityPerLine);
  return NextResponse.json(totals, { status: 201 });
}
