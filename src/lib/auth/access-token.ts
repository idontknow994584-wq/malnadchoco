import { createHmac, createHash } from "node:crypto";
import { env } from "@/lib/env";

/**
 * Guest order access tokens (Build Spec Section 9.3) are derived the same
 * way as pickup tokens (Section 15.2): token = HMAC(pepper, context),
 * only its SHA-256 is ever stored. Re-derivable server-side from
 * (orderId, nonce) at any time — notably by a webhook that never saw the
 * original plaintext token (Section 14.4's "webhook confirms, customer
 * gets the email" requirement).
 */
export function computeAccessToken(orderId: string, nonce: string): string {
  return createHmac("sha256", env.PICKUP_TOKEN_PEPPER)
    .update(`access:${orderId}:${nonce}`)
    .digest("base64url");
}

export function hashAccessToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
