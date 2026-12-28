import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { env } from "@/lib/env";

/**
 * TOTP secrets are stored encrypted at rest (AdminUser.totpSecretEnc),
 * using AES-256-GCM with TOTP_ENCRYPTION_KEY. The key env var can be any
 * length/format — it's hashed to a fixed 32-byte key here.
 */
function deriveKey(): Buffer {
  return createHash("sha256").update(env.TOTP_ENCRYPTION_KEY).digest();
}

export function encryptTotpSecret(secret: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", deriveKey(), iv);
  const encrypted = Buffer.concat([cipher.update(secret, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return Buffer.concat([iv, authTag, encrypted]).toString("base64");
}

export function decryptTotpSecret(encoded: string): string {
  const buffer = Buffer.from(encoded, "base64");
  const iv = buffer.subarray(0, 12);
  const authTag = buffer.subarray(12, 28);
  const encrypted = buffer.subarray(28);
  const decipher = createDecipheriv("aes-256-gcm", deriveKey(), iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8");
}
