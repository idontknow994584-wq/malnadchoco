import QRCode from "qrcode";
import { apiError } from "@/lib/api-error";
import { env } from "@/lib/env";
import { getOrderByAccessToken } from "@/services/order.service";
import { getPickupTokenForOrder } from "@/services/pickup-scan.service";

/**
 * Build Spec Section 15.2: the pickup QR, rendered on demand from the
 * order's stored nonce — the plaintext pickup token is never persisted,
 * so every render recomputes it fresh. Guest-accessible via the order's
 * own access token (same trust boundary as the tracking page itself).
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  const order = await getOrderByAccessToken(token);
  if (!order) {
    return apiError(404, "NOT_FOUND", "Order not found.");
  }

  const pickupToken = await getPickupTokenForOrder(order.id);
  if (!pickupToken) {
    return apiError(409, "NOT_CONFIRMED", "This order doesn't have a pickup QR yet.");
  }

  const scanUrl = `${env.NEXT_PUBLIC_APP_URL}/p/${pickupToken}`;
  const png = await QRCode.toBuffer(scanUrl, { type: "png", width: 320, margin: 2 });

  return new Response(new Uint8Array(png), {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "private, no-store",
    },
  });
}
