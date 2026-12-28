import { randomUUID } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/auth/password";

/**
 * Build Spec Section 9.2: the role permission matrix must be enforced
 * server-side on every admin route, not just hidden in the UI. getSession()
 * depends on next/headers' cookies(), which only has its request-scoped
 * AsyncLocalStorage context inside a real Next.js request — so, unlike the
 * webhook route, this can't be tested by importing the handler directly.
 * It exercises the real running dev server over HTTP instead, the same way
 * a browser would, including an actual password login (TOTP is skippable
 * here since only OWNER is forced to enrol at first login — Section 9.1 —
 * so STAFF/MANAGER test accounts with totpEnabled left false sign in in
 * one step, same as a real STAFF/MANAGER account that hasn't opted in).
 */
const BASE_URL = "http://localhost:3000";
const TEST_PASSWORD = "Test-Password-123!";

async function createAdmin(
  role: "STAFF" | "MANAGER",
): Promise<{ id: string; email: string }> {
  const email = `role-matrix-${role.toLowerCase()}-${randomUUID()}@example.com`;
  const admin = await db.adminUser.create({
    data: {
      name: `Role Matrix ${role}`,
      email,
      passwordHash: await hashPassword(TEST_PASSWORD),
      role,
      isActive: true,
      totpEnabled: false,
    },
  });
  return { id: admin.id, email };
}

async function loginAndGetCookie(email: string): Promise<string> {
  const response = await fetch(`${BASE_URL}/api/admin/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password: TEST_PASSWORD }),
  });
  if (response.status !== 200) {
    throw new Error(
      `Login failed with status ${response.status}: ${await response.text()}`,
    );
  }
  const body = (await response.json()) as {
    requiresTotpSetup: boolean;
    requiresTotpVerification: boolean;
  };
  if (body.requiresTotpSetup || body.requiresTotpVerification) {
    throw new Error("Test account unexpectedly required 2FA — fixture assumption broke.");
  }
  const setCookie = response.headers.get("set-cookie");
  if (!setCookie) throw new Error("Login succeeded but set no session cookie.");
  const [cookiePair] = setCookie.split(";");
  return cookiePair;
}

describe("Admin role/capability matrix (Section 9.2), enforced over real HTTP", () => {
  const adminIds: string[] = [];

  afterEach(async () => {
    if (adminIds.length > 0) {
      await db.adminSession.deleteMany({ where: { adminId: { in: adminIds } } });
      await db.adminUser.deleteMany({ where: { id: { in: adminIds } } });
      adminIds.length = 0;
    }
  });

  it("rejects an unauthenticated request with 401, not 403 or a silent allow", async () => {
    const response = await fetch(`${BASE_URL}/api/admin/orders`);
    expect(response.status).toBe(401);
  });

  it("lets a STAFF account reach a STAFF-level capability (orders.view)", async () => {
    const admin = await createAdmin("STAFF");
    adminIds.push(admin.id);
    const cookie = await loginAndGetCookie(admin.email);

    const response = await fetch(`${BASE_URL}/api/admin/orders`, {
      headers: { cookie },
    });
    expect(response.status).toBe(200);
  });

  it("denies a STAFF account an OWNER-level capability (settings.manage) with 403", async () => {
    const admin = await createAdmin("STAFF");
    adminIds.push(admin.id);
    const cookie = await loginAndGetCookie(admin.email);

    const response = await fetch(`${BASE_URL}/api/admin/settings`, {
      headers: { cookie },
    });
    expect(response.status).toBe(403);
  });

  it("denies a MANAGER account an OWNER-level capability (users.manage) with 403", async () => {
    const admin = await createAdmin("MANAGER");
    adminIds.push(admin.id);
    const cookie = await loginAndGetCookie(admin.email);

    const response = await fetch(`${BASE_URL}/api/admin/users`, {
      headers: { cookie },
    });
    expect(response.status).toBe(403);
  });

  it("lets a MANAGER account reach a MANAGER-level capability (inventory.view)", async () => {
    const admin = await createAdmin("MANAGER");
    adminIds.push(admin.id);
    const cookie = await loginAndGetCookie(admin.email);

    const response = await fetch(`${BASE_URL}/api/admin/inventory`, {
      headers: { cookie },
    });
    expect(response.status).toBe(200);
  });

  it("rejects a request with a garbage/forged session cookie as 401, not a crash", async () => {
    const response = await fetch(`${BASE_URL}/api/admin/orders`, {
      headers: { cookie: "__Host-admin-session=forged-token-value" },
    });
    expect(response.status).toBe(401);
  });
});
