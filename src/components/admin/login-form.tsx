"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";

type Stage = "credentials" | "totp-setup" | "totp-verify";

export function LoginForm() {
  const router = useRouter();
  const [stage, setStage] = useState<Stage>("credentials");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // TOTP setup state
  const [qrDataUri, setQrDataUri] = useState<string | null>(null);
  const [secretBase32, setSecretBase32] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [totpToken, setTotpToken] = useState("");

  async function submitCredentials(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body?.error?.message ?? "Sign in failed.");

      if (body.requiresTotpSetup) {
        const setupResponse = await fetch("/api/admin/auth/2fa/setup", {
          method: "POST",
        });
        const setup = await setupResponse.json();
        setSecretBase32(setup.secretBase32);
        setRecoveryCodes(setup.recoveryCodes);
        const QRCode = (await import("qrcode")).default;
        setQrDataUri(await QRCode.toDataURL(setup.otpauthUri));
        setStage("totp-setup");
      } else if (body.requiresTotpVerification) {
        setStage("totp-verify");
      } else {
        router.push("/admin/dashboard");
        router.refresh();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  }

  async function confirmSetup(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch("/api/admin/auth/2fa/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: totpToken, secretBase32, recoveryCodes }),
      });
      const body = await response.json();
      if (!response.ok)
        throw new Error(body?.error?.message ?? "Couldn't confirm that code.");
      router.push("/admin/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  }

  async function verifyLogin(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch("/api/admin/auth/2fa/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: totpToken }),
      });
      const body = await response.json();
      if (!response.ok)
        throw new Error(body?.error?.message ?? "Couldn't confirm that code.");
      router.push("/admin/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  }

  if (stage === "totp-setup") {
    return (
      <form onSubmit={confirmSetup} className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">Set up two-factor authentication</h2>
        <p className="text-sm text-[var(--color-ink-text)]/70">
          Scan this QR code with an authenticator app (Google Authenticator, Authy,
          1Password), then enter the 6-digit code it shows.
        </p>
        {qrDataUri && (
          // eslint-disable-next-line @next/next/no-img-element -- data: URI, next/image doesn't support it
          <img
            src={qrDataUri}
            alt="TOTP QR code"
            width={200}
            height={200}
            className="self-center"
          />
        )}
        <p className="text-center text-xs text-[var(--color-ink-text)]/50">
          Or enter this key manually: <code className="font-mono">{secretBase32}</code>
        </p>

        <div className="rounded-[var(--radius-brand)] bg-[var(--color-warning)]/10 p-3 text-xs">
          <p className="mb-1 font-semibold">Save these recovery codes — shown once:</p>
          <div className="grid grid-cols-2 gap-1 font-mono">
            {recoveryCodes.map((code) => (
              <span key={code}>{code}</span>
            ))}
          </div>
        </div>

        <input
          type="text"
          inputMode="numeric"
          placeholder="6-digit code"
          value={totpToken}
          onChange={(e) => setTotpToken(e.target.value)}
          required
          className="w-full rounded-[var(--radius-brand)] border border-[var(--color-cocoa-dark)]/20 px-3 py-2 text-sm"
        />
        {error && (
          <p role="alert" className="text-sm text-[var(--color-error)]">
            {error}
          </p>
        )}
        <Button type="submit" disabled={submitting}>
          {submitting ? "Confirming..." : "Confirm and finish setup"}
        </Button>
      </form>
    );
  }

  if (stage === "totp-verify") {
    return (
      <form onSubmit={verifyLogin} className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">Enter your 2FA code</h2>
        <input
          type="text"
          inputMode="numeric"
          placeholder="6-digit code or recovery code"
          value={totpToken}
          onChange={(e) => setTotpToken(e.target.value)}
          required
          autoFocus
          className="w-full rounded-[var(--radius-brand)] border border-[var(--color-cocoa-dark)]/20 px-3 py-2 text-sm"
        />
        {error && (
          <p role="alert" className="text-sm text-[var(--color-error)]">
            {error}
          </p>
        )}
        <Button type="submit" disabled={submitting}>
          {submitting ? "Verifying..." : "Verify"}
        </Button>
      </form>
    );
  }

  return (
    <form onSubmit={submitCredentials} className="flex flex-col gap-4">
      <div>
        <label htmlFor="email" className="mb-1 block text-sm font-medium">
          Email
        </label>
        <input
          id="email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          autoFocus
          className="w-full rounded-[var(--radius-brand)] border border-[var(--color-cocoa-dark)]/20 px-3 py-2 text-sm"
        />
      </div>
      <div>
        <label htmlFor="password" className="mb-1 block text-sm font-medium">
          Password
        </label>
        <input
          id="password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          className="w-full rounded-[var(--radius-brand)] border border-[var(--color-cocoa-dark)]/20 px-3 py-2 text-sm"
        />
      </div>
      {error && (
        <p role="alert" className="text-sm text-[var(--color-error)]">
          {error}
        </p>
      )}
      <Button type="submit" disabled={submitting}>
        {submitting ? "Signing in..." : "Sign in"}
      </Button>
    </form>
  );
}
