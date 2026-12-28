import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/api-error";
import { isTrustedOrigin } from "@/lib/csrf";
import {
  CartError,
  getCartTotals,
  getCurrentCart,
  removeCartItem,
  updateCartItemQuantity,
} from "@/services/cart.service";
import { getPublicSettings } from "@/services/content.service";

const bodySchema = z.object({ quantity: z.number().int().min(1) });

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!isTrustedOrigin(request)) {
    return apiError(403, "FORBIDDEN_ORIGIN", "Request origin not allowed.");
  }
  const { id } = await params;

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Invalid request body.");
  }

  const cart = await getCurrentCart();
  if (!cart) return apiError(404, "CART_NOT_FOUND", "No cart found.");

  const settings = await getPublicSettings();
  try {
    await updateCartItemQuantity(
      cart.id,
      id,
      parsed.data.quantity,
      settings.maxQuantityPerLine,
    );
  } catch (error) {
    if (error instanceof CartError) {
      const status = error.code === "NOT_FOUND" ? 404 : 400;
      return apiError(status, error.code, error.message);
    }
    throw error;
  }

  const totals = await getCartTotals(cart.id, settings.maxQuantityPerLine);
  return NextResponse.json(totals);
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!isTrustedOrigin(request)) {
    return apiError(403, "FORBIDDEN_ORIGIN", "Request origin not allowed.");
  }
  const { id } = await params;

  const cart = await getCurrentCart();
  if (!cart) return apiError(404, "CART_NOT_FOUND", "No cart found.");

  const settings = await getPublicSettings();
  try {
    await removeCartItem(cart.id, id);
  } catch (error) {
    if (error instanceof CartError) {
      return apiError(404, error.code, error.message);
    }
    throw error;
  }

  const totals = await getCartTotals(cart.id, settings.maxQuantityPerLine);
  return NextResponse.json(totals);
}
