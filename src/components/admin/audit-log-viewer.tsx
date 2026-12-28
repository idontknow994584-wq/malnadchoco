"use client";

import { useState } from "react";

interface AuditEntry {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: unknown;
  createdAt: string;
  admin: { id: string; name: string; email: string } | null;
}

const inputClass =
  "rounded-[var(--radius-brand)] border border-[var(--color-cocoa-dark)]/20 px-3 py-2 text-sm";

export function AuditLogViewer({ initialEntries }: { initialEntries: AuditEntry[] }) {
  const [entries, setEntries] = useState(initialEntries);
  const [search, setSearch] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [loading, setLoading] = useState(false);

  async function applyFilters(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (dateFrom) params.set("dateFrom", dateFrom);
    if (dateTo) params.set("dateTo", dateTo);
    const res = await fetch(`/api/admin/audit-log?${params.toString()}`);
    const body = await res.json();
    setLoading(false);
    if (res.ok) setEntries(body.entries);
  }

  return (
    <div className="space-y-4">
      <form
        onSubmit={(e) => void applyFilters(e)}
        className="flex flex-wrap items-end gap-3"
      >
        <label className="space-y-1">
          <span className="block text-sm font-medium text-[var(--color-cocoa-dark)]">
            Action contains
          </span>
          <input
            className={inputClass}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="e.g. orders.cancel"
          />
        </label>
        <label className="space-y-1">
          <span className="block text-sm font-medium text-[var(--color-cocoa-dark)]">
            From
          </span>
          <input
            type="date"
            className={inputClass}
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
          />
        </label>
        <label className="space-y-1">
          <span className="block text-sm font-medium text-[var(--color-cocoa-dark)]">
            To
          </span>
          <input
            type="date"
            className={inputClass}
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
          />
        </label>
        <button
          type="submit"
          disabled={loading}
          className="rounded-full bg-[var(--color-cocoa-dark)] px-5 py-2 text-sm font-semibold text-white disabled:opacity-50"
        >
          {loading ? "Loading…" : "Filter"}
        </button>
      </form>

      <div className="overflow-x-auto rounded-[var(--radius-brand)] bg-white shadow-[var(--shadow-brand)]">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[var(--color-cocoa-dark)]/10 text-[var(--color-ink-text)]/60">
            <tr>
              <th className="px-4 py-3">When</th>
              <th className="px-4 py-3">Admin</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Entity</th>
              <th className="px-4 py-3">Details</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) => (
              <tr
                key={entry.id}
                className="border-b border-[var(--color-cocoa-dark)]/5 align-top"
              >
                <td className="whitespace-nowrap px-4 py-3">
                  {new Date(entry.createdAt).toLocaleString("en-IN")}
                </td>
                <td className="px-4 py-3">{entry.admin?.name ?? "—"}</td>
                <td className="px-4 py-3 font-mono text-xs">{entry.action}</td>
                <td className="px-4 py-3">
                  {entry.entityType}
                  {entry.entityId && (
                    <span className="block text-xs opacity-60">{entry.entityId}</span>
                  )}
                </td>
                <td
                  className="max-w-xs truncate px-4 py-3 text-xs opacity-70"
                  title={JSON.stringify(entry.metadata)}
                >
                  {entry.metadata ? JSON.stringify(entry.metadata) : ""}
                </td>
              </tr>
            ))}
            {entries.length === 0 && (
              <tr>
                <td
                  colSpan={5}
                  className="px-4 py-6 text-center text-[var(--color-ink-text)]/60"
                >
                  No audit log entries match these filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
