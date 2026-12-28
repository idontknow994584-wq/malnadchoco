"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  role: "STAFF" | "MANAGER" | "OWNER";
  isActive: boolean;
  lockedUntil: string | null;
  createdAt: string;
}

const inputClass =
  "rounded-[var(--radius-brand)] border border-[var(--color-cocoa-dark)]/20 px-3 py-2 text-sm";

export function UsersManager({
  users,
  currentAdminId,
}: {
  users: AdminUserRow[];
  currentAdminId: string;
}) {
  const router = useRouter();
  const [form, setForm] = useState({ name: "", email: "", role: "STAFF" as const });
  const [error, setError] = useState<string | null>(null);
  const [generatedPassword, setGeneratedPassword] = useState<{
    email: string;
    password: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  async function createUser(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const body = await res.json();
    setBusy(false);
    if (!res.ok) {
      setError(body.error?.message ?? "Couldn't create this user.");
      return;
    }
    setGeneratedPassword({ email: form.email, password: body.generatedPassword });
    setForm({ name: "", email: "", role: "STAFF" });
    router.refresh();
  }

  async function update(id: string, updates: { role?: string; isActive?: boolean }) {
    setError(null);
    const res = await fetch(`/api/admin/users/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updates),
    });
    const body = await res.json();
    if (!res.ok) {
      setError(body.error?.message ?? "Couldn't update this user.");
      return;
    }
    router.refresh();
  }

  async function resetPassword(id: string, email: string) {
    if (
      !window.confirm(
        `Reset the password for ${email}? Their current password stops working immediately.`,
      )
    ) {
      return;
    }
    const res = await fetch(`/api/admin/users/${id}/reset-password`, { method: "POST" });
    const body = await res.json();
    if (!res.ok) {
      setError(body.error?.message ?? "Couldn't reset this password.");
      return;
    }
    setGeneratedPassword({ email, password: body.generatedPassword });
  }

  return (
    <div className="space-y-6">
      {error && <p className="text-sm text-[var(--color-error)]">{error}</p>}

      {generatedPassword && (
        <div className="rounded-[var(--radius-brand)] border border-[var(--color-gold-accent)] bg-[var(--color-cream-bg)] p-4 text-sm">
          <p className="font-semibold text-[var(--color-cocoa-dark)]">
            One-time password for {generatedPassword.email}
          </p>
          <p className="mt-1 font-mono text-base">{generatedPassword.password}</p>
          <p className="mt-1 text-[var(--color-ink-text)]/70">
            Shown once — copy it now and hand it to them directly. They&apos;ll set up 2FA
            on first login.
          </p>
          <button
            type="button"
            onClick={() => setGeneratedPassword(null)}
            className="mt-2 text-xs underline"
          >
            Dismiss
          </button>
        </div>
      )}

      <form
        onSubmit={(e) => void createUser(e)}
        className="flex flex-wrap items-end gap-3 rounded-[var(--radius-brand)] bg-white p-5 shadow-[var(--shadow-brand)]"
      >
        <label className="space-y-1">
          <span className="block text-sm font-medium text-[var(--color-cocoa-dark)]">
            Name
          </span>
          <input
            required
            className={inputClass}
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
          />
        </label>
        <label className="space-y-1">
          <span className="block text-sm font-medium text-[var(--color-cocoa-dark)]">
            Email
          </span>
          <input
            required
            type="email"
            className={inputClass}
            value={form.email}
            onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
          />
        </label>
        <label className="space-y-1">
          <span className="block text-sm font-medium text-[var(--color-cocoa-dark)]">
            Role
          </span>
          <select
            className={inputClass}
            value={form.role}
            onChange={(e) =>
              setForm((f) => ({ ...f, role: e.target.value as typeof f.role }))
            }
          >
            <option value="STAFF">Staff</option>
            <option value="MANAGER">Manager</option>
            <option value="OWNER">Owner</option>
          </select>
        </label>
        <Button type="submit" disabled={busy}>
          {busy ? "Creating…" : "Create admin"}
        </Button>
      </form>

      <div className="overflow-x-auto rounded-[var(--radius-brand)] bg-white shadow-[var(--shadow-brand)]">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[var(--color-cocoa-dark)]/10 text-[var(--color-ink-text)]/60">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-b border-[var(--color-cocoa-dark)]/5">
                <td className="px-4 py-3">
                  {u.name}{" "}
                  {u.id === currentAdminId && (
                    <span className="text-xs opacity-60">(you)</span>
                  )}
                </td>
                <td className="px-4 py-3">{u.email}</td>
                <td className="px-4 py-3">
                  {u.id === currentAdminId ? (
                    u.role
                  ) : (
                    <select
                      className={inputClass}
                      value={u.role}
                      onChange={(e) => void update(u.id, { role: e.target.value })}
                    >
                      <option value="STAFF">Staff</option>
                      <option value="MANAGER">Manager</option>
                      <option value="OWNER">Owner</option>
                    </select>
                  )}
                </td>
                <td className="px-4 py-3">
                  <Badge tone={u.isActive ? "success" : "neutral"}>
                    {u.isActive ? "Active" : "Deactivated"}
                  </Badge>
                  {u.lockedUntil && new Date(u.lockedUntil) > new Date() && (
                    <Badge tone="warning">Locked</Badge>
                  )}
                </td>
                <td className="px-4 py-3 space-x-2">
                  {u.id !== currentAdminId && (
                    <button
                      type="button"
                      onClick={() => void update(u.id, { isActive: !u.isActive })}
                      className="text-xs underline"
                    >
                      {u.isActive ? "Deactivate" : "Reactivate"}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void resetPassword(u.id, u.email)}
                    className="text-xs underline"
                  >
                    Reset password
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
