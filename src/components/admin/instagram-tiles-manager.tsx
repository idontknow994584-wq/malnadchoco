"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

interface InstagramTile {
  imageUrl: string;
  linkUrl: string;
}

const inputClass =
  "w-full rounded-[var(--radius-brand)] border border-[var(--color-cocoa-medium)]/30 bg-[var(--color-cream-bg)] px-3 py-2 text-sm";

export function InstagramTilesManager({ tiles: initial }: { tiles: InstagramTile[] }) {
  const [rows, setRows] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function update(index: number, patch: Partial<InstagramTile>) {
    setRows((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)));
    setSaved(false);
  }

  function addRow() {
    setRows((prev) => [...prev, { imageUrl: "", linkUrl: "" }]);
    setSaved(false);
  }

  function removeRow(index: number) {
    setRows((prev) => prev.filter((_, i) => i !== index));
    setSaved(false);
  }

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const cleaned = rows.filter((r) => r.imageUrl.trim() && r.linkUrl.trim());
      const res = await fetch("/api/admin/content/instagram-tiles", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tiles: cleaned }),
      });
      if (!res.ok) {
        setError("Could not save — check every URL is valid.");
        return;
      }
      setRows(cleaned);
      setSaved(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {rows.map((row, i) => (
        <div
          key={i}
          className="flex flex-col gap-2 rounded-[var(--radius-brand)] border border-[var(--color-cocoa-medium)]/20 bg-white p-3 sm:flex-row sm:items-center"
        >
          <input
            className={inputClass}
            placeholder="Image URL"
            value={row.imageUrl}
            onChange={(e) => update(i, { imageUrl: e.target.value })}
          />
          <input
            className={inputClass}
            placeholder="Link URL (Instagram post)"
            value={row.linkUrl}
            onChange={(e) => update(i, { linkUrl: e.target.value })}
          />
          <Button variant="ghost" size="md" onClick={() => removeRow(i)}>
            Remove
          </Button>
        </div>
      ))}
      {error ? <p className="text-sm text-[var(--color-error)]">{error}</p> : null}
      <div className="flex items-center gap-3">
        <Button variant="secondary" size="md" onClick={addRow}>
          Add tile
        </Button>
        <Button size="md" onClick={save} disabled={saving}>
          {saving ? "Saving…" : "Save tiles"}
        </Button>
        {saved ? (
          <span className="text-sm text-[var(--color-success)]">Saved.</span>
        ) : null}
      </div>
    </div>
  );
}
