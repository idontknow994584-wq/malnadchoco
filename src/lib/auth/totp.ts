import * as OTPAuth from "otpauth";
import { randomBytes, createHash } from "node:crypto";

/** Build Spec Section 9.1/9.2: TOTP 2FA (mandatory for OWNER), 10 single-use recovery codes. */

export function generateTotpSecret(): OTPAuth.Secret {
  return new OTPAuth.Secret({ size: 20 });
}

export function buildTotp(label: string, secret: OTPAuth.Secret, issuer: string) {
  return new OTPAuth.TOTP({
    issuer,
    label,
    algorithm: "SHA1",
    digits: 6,
    period: 30,
    secret,
  });
}

/** Validates a 6-digit code with a ±1 step window for clock drift. */
export function verifyTotpToken(totp: OTPAuth.TOTP, token: string): boolean {
  const delta = totp.validate({ token, window: 1 });
  return delta !== null;
}

const RECOVERY_CODE_COUNT = 10;

/** Plain-text recovery codes, shown once. Only their hashes are stored. */
export function generateRecoveryCodes(): string[] {
  return Array.from({ length: RECOVERY_CODE_COUNT }, () =>
    randomBytes(5)
      .toString("hex")
      .toUpperCase()
      .match(/.{1,5}/g)!
      .join("-"),
  );
}

export function hashRecoveryCode(code: string): string {
  return createHash("sha256").update(code.toUpperCase()).digest("hex");
}
