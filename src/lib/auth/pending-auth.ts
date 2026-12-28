import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { env } from "@/lib/env";

/**
 * The gap between "password verified" and "TOTP verified" during login.
 * A short-lived, HMAC-signed cookie (no DB row needed) carries the admin
 * id for up to 5 minutes while the user enters their 2FA code.
 */
const PENDING_COOKIE = "__Host-admin-pending";
const TTL_MS = 5 * 60 * 1000;

function sign(adminId: string, expiresAt: number): string {
  const payload = `${adminId}.${expiresAt}`;
  const mac = createHmac("sha256", env.AUTH_SECRET).update(payload).digest("base64url");
  return `${payload}.${mac}`;
}

export async function setPendingAuth(adminId: string): Promise<void> {
  const expiresAt = Date.now() + TTL_MS;
  const value = sign(adminId, expiresAt);
  const cookieStore = await cookies();
  cookieStore.set(PENDING_COOKIE, value, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: TTL_MS / 1000,
  });
}

export async function getPendingAuth(): Promise<string | null> {
  const cookieStore = await cookies();
  const value = cookieStore.get(PENDING_COOKIE)?.value;
  if (!value) return null;

  const parts = value.split(".");
  if (parts.length !== 3) return null;
  const [adminId, expiresAtStr, mac] = parts;
  const expiresAt = Number(expiresAtStr);
  if (!Number.isFinite(expiresAt) || expiresAt < Date.now()) return null;

  const expected = sign(adminId, expiresAt).split(".")[2];
  const a = Buffer.from(mac);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  return adminId;
}

export async function clearPendingAuth(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(PENDING_COOKIE);
}
