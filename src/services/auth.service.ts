import { db } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import {
  buildTotp,
  generateRecoveryCodes,
  generateTotpSecret,
  hashRecoveryCode,
  verifyTotpToken,
} from "@/lib/auth/totp";
import { decryptTotpSecret, encryptTotpSecret } from "@/lib/auth/totp-crypto";
import * as OTPAuth from "otpauth";

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;
const GENERIC_LOGIN_ERROR = "Incorrect email or password.";

export class AuthServiceError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

export interface LoginResult {
  adminId: string;
  requiresTotpSetup: boolean;
  requiresTotpVerification: boolean;
}

/**
 * Build Spec Section 9.1: one generic error message for any login
 * failure (wrong email, wrong password, locked account all look the
 * same to the caller) so the response never reveals which part was
 * wrong. Locks the account for 15 minutes after 5 failed attempts.
 */
export async function login(email: string, password: string): Promise<LoginResult> {
  const admin = await db.adminUser.findUnique({ where: { email } });

  if (!admin || !admin.isActive) {
    throw new AuthServiceError("INVALID_CREDENTIALS", GENERIC_LOGIN_ERROR);
  }

  if (admin.lockedUntil && admin.lockedUntil > new Date()) {
    throw new AuthServiceError("INVALID_CREDENTIALS", GENERIC_LOGIN_ERROR);
  }

  const passwordOk = await verifyPassword(admin.passwordHash, password);
  if (!passwordOk) {
    const failedCount = admin.failedLoginCount + 1;
    await db.adminUser.update({
      where: { id: admin.id },
      data: {
        failedLoginCount: failedCount,
        lockedUntil:
          failedCount >= MAX_FAILED_ATTEMPTS
            ? new Date(Date.now() + LOCKOUT_MINUTES * 60 * 1000)
            : null,
      },
    });
    throw new AuthServiceError("INVALID_CREDENTIALS", GENERIC_LOGIN_ERROR);
  }

  await db.adminUser.update({
    where: { id: admin.id },
    data: { failedLoginCount: 0, lockedUntil: null },
  });

  return {
    adminId: admin.id,
    // OWNER must enrol TOTP at first login (Section 9.1).
    requiresTotpSetup: admin.role === "OWNER" && !admin.totpEnabled,
    requiresTotpVerification: admin.totpEnabled,
  };
}

export interface TotpSetupResult {
  secretBase32: string;
  otpauthUri: string;
  recoveryCodes: string[];
}

/** Begins TOTP enrolment: generates a secret (not yet saved) and recovery codes. */
export function beginTotpSetup(adminEmail: string): TotpSetupResult {
  const secret = generateTotpSecret();
  const totp = buildTotp(adminEmail, secret, "Choco Brand Admin");
  return {
    secretBase32: secret.base32,
    otpauthUri: totp.toString(),
    recoveryCodes: generateRecoveryCodes(),
  };
}

/** Confirms the first TOTP code and persists the secret + hashed recovery codes. */
export async function confirmTotpSetup(
  adminId: string,
  secretBase32: string,
  token: string,
  recoveryCodes: string[],
): Promise<void> {
  const secret = OTPAuth.Secret.fromBase32(secretBase32);
  const admin = await db.adminUser.findUniqueOrThrow({ where: { id: adminId } });
  const totp = buildTotp(admin.email, secret, "Choco Brand Admin");

  if (!verifyTotpToken(totp, token)) {
    throw new AuthServiceError(
      "INVALID_TOTP_CODE",
      "That code didn't match. Please try again.",
    );
  }

  await db.$transaction(async (tx) => {
    await tx.adminUser.update({
      where: { id: adminId },
      data: { totpSecretEnc: encryptTotpSecret(secretBase32), totpEnabled: true },
    });
    await tx.adminRecoveryCode.deleteMany({ where: { adminId } });
    await tx.adminRecoveryCode.createMany({
      data: recoveryCodes.map((code) => ({ adminId, codeHash: hashRecoveryCode(code) })),
    });
  });
}

/** Verifies a TOTP code (or a recovery code) during login. */
export async function verifyTotpLogin(adminId: string, token: string): Promise<boolean> {
  const admin = await db.adminUser.findUniqueOrThrow({ where: { id: adminId } });
  if (!admin.totpSecretEnc) return false;

  const secretBase32 = decryptTotpSecret(admin.totpSecretEnc);
  const secret = OTPAuth.Secret.fromBase32(secretBase32);
  const totp = buildTotp(admin.email, secret, "Choco Brand Admin");

  if (verifyTotpToken(totp, token)) return true;

  // Fall back to a single-use recovery code.
  const codeHash = hashRecoveryCode(token);
  const recoveryCode = await db.adminRecoveryCode.findFirst({
    where: { adminId, codeHash, usedAt: null },
  });
  if (!recoveryCode) return false;

  await db.adminRecoveryCode.update({
    where: { id: recoveryCode.id },
    data: { usedAt: new Date() },
  });
  return true;
}

export { hashPassword };
