import { randomBytes, createHash } from "node:crypto";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import type { AdminRole } from "@prisma/client";

/**
 * Admin sessions (Build Spec Section 9.1): database-backed, only a hash
 * of the token is stored, httpOnly/Secure/SameSite=Lax/__Host- cookie.
 * Idle timeout 12h (tracked via updatedAt), absolute timeout 7d (expiresAt).
 * Token rotates on every login.
 */

const SESSION_COOKIE = "__Host-admin-session";
const ABSOLUTE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const IDLE_TTL_MS = 12 * 60 * 60 * 1000;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export interface SessionContext {
  adminId: string;
  role: AdminRole;
  name: string;
  email: string;
}

export async function createSession(
  adminId: string,
  request: { ip?: string; userAgent?: string },
): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + ABSOLUTE_TTL_MS);

  await db.adminSession.create({
    data: {
      adminId,
      tokenHash: hashToken(token),
      expiresAt,
      ip: request.ip,
      userAgent: request.userAgent,
    },
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

/** Reads the session cookie and returns the signed-in admin, or null. Bumps idle expiry on success. */
export async function getSession(): Promise<SessionContext | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const session = await db.adminSession.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { admin: true },
  });
  if (!session) return null;

  const now = new Date();
  if (session.expiresAt < now) {
    await db.adminSession.delete({ where: { id: session.id } });
    return null;
  }
  if (now.getTime() - session.updatedAt.getTime() > IDLE_TTL_MS) {
    await db.adminSession.delete({ where: { id: session.id } });
    return null;
  }
  if (!session.admin.isActive) {
    return null;
  }

  // Bump idle expiry (touch updatedAt) — fire and forget is fine here.
  await db.adminSession.update({ where: { id: session.id }, data: {} });

  return {
    adminId: session.admin.id,
    role: session.admin.role,
    name: session.admin.name,
    email: session.admin.email,
  };
}

export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (token) {
    await db.adminSession.deleteMany({ where: { tokenHash: hashToken(token) } });
  }
  cookieStore.delete(SESSION_COOKIE);
}
