import { cookies } from "next/headers";
import { randomBytes, createHash } from "node:crypto";
import { db } from "@/lib/db";
import { addPaise, multiplyPaise } from "@/lib/money";
import { calculateOrderTax } from "@/lib/tax";

/**
 * Cart (Build Spec Section 7, 11.5). The cart cookie holds a random
 * token — only its hash is stored server-side, same pattern as guest
 * order access tokens (Section 9.3) — so a leaked cookie can't be used to
 * look up the cart row directly from a DB dump.
 */

const CART_COOKIE = "__Host-cart-token";
const CART_TTL_DAYS = 30;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Reads the cart cookie and loads (or creates) the matching Cart row. */
export async function getOrCreateCart() {
  const cookieStore = await cookies();
  const existingToken = cookieStore.get(CART_COOKIE)?.value;

  if (existingToken) {
    const existing = await db.cart.findUnique({
      where: { sessionToken: hashToken(existingToken) },
    });
    if (existing && existing.expiresAt > new Date()) {
      return existing;
    }
  }

  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + CART_TTL_DAYS * 24 * 60 * 60 * 1000);
  const cart = await db.cart.create({
    data: { sessionToken: hashToken(token), expiresAt },
  });

  cookieStore.set(CART_COOKIE, token, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: CART_TTL_DAYS * 24 * 60 * 60,
  });

  return cart;
}

/** Reads the current cart without creating one (for read-only checks like header count). */
export async function getCurrentCart() {
  const cookieStore = await cookies();
  const token = cookieStore.get(CART_COOKIE)?.value;
  if (!token) return null;
  const cart = await db.cart.findUnique({ where: { sessionToken: hashToken(token) } });
  if (!cart || cart.expiresAt <= new Date()) return null;
  return cart;
}

const cartItemInclude = {
  variant: {
    include: {
      product: {
        include: { images: { take: 1, orderBy: { sortOrder: "asc" as const } } },
      },
    },
  },
} satisfies import("@prisma/client").Prisma.CartItemInclude;

export interface CartLine {
  id: string;
  variantId: string;
  productSlug: string;
  productName: string;
  variantName: string;
  imageUrl: string | null;
  quantity: number;
  unitPricePaise: number;
  lineTotalPaise: number;
  gstRateBps: number;
  isActive: boolean;
  stockQuantity: number;
  trackInventory: boolean;
  maxQuantityPerLine: number;
}

export interface CartTotals {
  lines: CartLine[];
  subtotalPaise: number;
  taxPaise: number;
  totalPaise: number;
  itemCount: number;
}

/**
 * The server is the sole authority on price (Section 8.2): every total
 * here is computed fresh from the current ProductVariant row, never from
 * anything cached on the CartItem.
 */
export async function getCartTotals(
  cartId: string,
  maxQuantityPerLine: number,
): Promise<CartTotals> {
  const items = await db.cartItem.findMany({
    where: { cartId },
    include: cartItemInclude,
    orderBy: { createdAt: "asc" },
  });

  const lines: CartLine[] = items.map((item) => {
    const variant = item.variant;
    const lineTotal = multiplyPaise(variant.pricePaise, item.quantity);
    return {
      id: item.id,
      variantId: variant.id,
      productSlug: variant.product.slug,
      productName: variant.product.name,
      variantName: variant.name,
      imageUrl: variant.product.images[0]?.url ?? null,
      quantity: item.quantity,
      unitPricePaise: variant.pricePaise,
      lineTotalPaise: lineTotal,
      gstRateBps: variant.product.gstRateBps,
      isActive:
        variant.isActive &&
        !variant.deletedAt &&
        variant.product.isActive &&
        !variant.product.deletedAt,
      stockQuantity: variant.stockQuantity,
      trackInventory: variant.trackInventory,
      maxQuantityPerLine,
    };
  });

  const subtotalPaise = addPaise(...lines.map((l) => l.lineTotalPaise));
  const taxPaise = calculateOrderTax(
    lines.map((l) => ({ lineTotalPaise: l.lineTotalPaise, gstRateBps: l.gstRateBps })),
  );

  return {
    lines,
    subtotalPaise,
    taxPaise,
    totalPaise: subtotalPaise,
    itemCount: lines.reduce((sum, l) => sum + l.quantity, 0),
  };
}

export class CartError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

async function assertAddable(
  variantId: string,
  requestedQuantity: number,
  maxQuantityPerLine: number,
) {
  if (requestedQuantity < 1 || !Number.isInteger(requestedQuantity)) {
    throw new CartError("INVALID_QUANTITY", "Quantity must be a positive whole number.");
  }
  if (requestedQuantity > maxQuantityPerLine) {
    throw new CartError(
      "MAX_QUANTITY_EXCEEDED",
      `Maximum ${maxQuantityPerLine} per item.`,
    );
  }
  const variant = await db.productVariant.findUnique({
    where: { id: variantId },
    include: { product: true },
  });
  if (
    !variant ||
    variant.deletedAt ||
    !variant.isActive ||
    !variant.product.isActive ||
    variant.product.deletedAt
  ) {
    throw new CartError("PRODUCT_UNAVAILABLE", "This product is no longer available.");
  }
  return variant;
}

export async function addCartItem(
  cartId: string,
  variantId: string,
  quantity: number,
  maxQuantityPerLine: number,
) {
  await assertAddable(variantId, quantity, maxQuantityPerLine);

  const existing = await db.cartItem.findUnique({
    where: { cartId_variantId: { cartId, variantId } },
  });

  if (existing) {
    const newQuantity = Math.min(existing.quantity + quantity, maxQuantityPerLine);
    await db.cartItem.update({
      where: { id: existing.id },
      data: { quantity: newQuantity },
    });
  } else {
    await db.cartItem.create({ data: { cartId, variantId, quantity } });
  }
}

export async function updateCartItemQuantity(
  cartId: string,
  itemId: string,
  quantity: number,
  maxQuantityPerLine: number,
) {
  if (quantity < 1 || !Number.isInteger(quantity) || quantity > maxQuantityPerLine) {
    throw new CartError(
      "INVALID_QUANTITY",
      `Quantity must be between 1 and ${maxQuantityPerLine}.`,
    );
  }
  const item = await db.cartItem.findUnique({ where: { id: itemId } });
  if (!item || item.cartId !== cartId) {
    throw new CartError("NOT_FOUND", "Cart item not found.");
  }
  await db.cartItem.update({ where: { id: itemId }, data: { quantity } });
}

export async function removeCartItem(cartId: string, itemId: string) {
  const item = await db.cartItem.findUnique({ where: { id: itemId } });
  if (!item || item.cartId !== cartId) {
    throw new CartError("NOT_FOUND", "Cart item not found.");
  }
  await db.cartItem.delete({ where: { id: itemId } });
}
