import { randomUUID } from "node:crypto";
import type { AdminRole } from "@prisma/client";
import { db } from "@/lib/db";
import { hashPassword } from "@/services/auth.service";

export class AdminUserError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

export async function listAdminUsers() {
  return db.adminUser.findMany({
    orderBy: { createdAt: "asc" },
    omit: { passwordHash: true, totpSecretEnc: true },
  });
}

/**
 * Creates a new admin user with a random one-time password, the same
 * pattern `prisma/seed.ts` uses for the initial OWNER account — shown
 * once in the response, never stored in plaintext or emailed (no
 * invite-by-email flow exists yet; the owner hands the password to the
 * new staff member directly, same as the seed script's console output).
 */
export async function createAdminUser(
  name: string,
  email: string,
  role: AdminRole,
): Promise<{ id: string; generatedPassword: string }> {
  const existing = await db.adminUser.findUnique({ where: { email } });
  if (existing) {
    throw new AdminUserError("EMAIL_TAKEN", "An admin with this email already exists.");
  }
  const generatedPassword = randomUUID();
  const passwordHash = await hashPassword(generatedPassword);
  const user = await db.adminUser.create({
    data: { name, email, role, passwordHash },
  });
  return { id: user.id, generatedPassword };
}

/**
 * Guards against an OWNER locking themselves (or the last OWNER) out:
 * refuses to demote or deactivate your own account, and refuses to leave
 * zero active OWNER accounts.
 */
export async function updateAdminUser(
  id: string,
  actingAdminId: string,
  updates: { role?: AdminRole; isActive?: boolean },
): Promise<void> {
  if (id === actingAdminId) {
    throw new AdminUserError(
      "CANNOT_EDIT_SELF",
      "You can't change your own role or active status.",
    );
  }
  const target = await db.adminUser.findUniqueOrThrow({ where: { id } });

  const willLoseOwner =
    target.role === "OWNER" &&
    ((updates.role && updates.role !== "OWNER") || updates.isActive === false);
  if (willLoseOwner) {
    const otherActiveOwners = await db.adminUser.count({
      where: { role: "OWNER", isActive: true, id: { not: id } },
    });
    if (otherActiveOwners === 0) {
      throw new AdminUserError(
        "LAST_OWNER",
        "At least one active OWNER account must remain.",
      );
    }
  }

  await db.adminUser.update({ where: { id }, data: updates });
}

/** Resets a locked-out or forgotten password — same one-time-password pattern as creation. */
export async function resetAdminPassword(id: string): Promise<string> {
  const generatedPassword = randomUUID();
  const passwordHash = await hashPassword(generatedPassword);
  await db.adminUser.update({
    where: { id },
    data: { passwordHash, failedLoginCount: 0, lockedUntil: null },
  });
  return generatedPassword;
}
