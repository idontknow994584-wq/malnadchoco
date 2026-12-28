"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

interface Testimonial {
  author: string;
  quote: string;
}

const inputClass =
  "w-full rounded-[var(--radius-brand)] border border-[var(--color-cocoa-medium)]/30 bg-[var(--color-cream-bg)] px-3 py-2 text-sm";

export function TestimonialsManager({
  testimonials: initial,
}: {
  testimonials: Testimonial[];
}) {
  const [rows, setRows] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  function update(index: number, patch: Partial<Testimonial>) {
    setRows((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)));
    setSaved(false);
  }

  function addRow() {
    setRows((prev) => [...prev, { author: "", quote: "" }]);
    setSaved(false);
  }

  function removeRow(index: number) {
    setRows((prev) => prev.filter((_, i) => i !== index));
    setSaved(false);
  }

  async function save() {
    setSaving(true);
    try {
      const cleaned = rows.filter((r) => r.author.trim() && r.quote.trim());
      const res = await fetch("/api/admin/content/testimonials", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ testimonials: cleaned }),
      });
      if (res.ok) {
        setRows(cleaned);
        setSaved(true);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {rows.map((row, i) => (
        <div
          key={i}
          className="flex flex-col gap-2 rounded-[var(--radius-brand)] border border-[var(--color-cocoa-medium)]/20 bg-white p-3 sm:flex-row sm:items-start"
        >
          <input
            className={`${inputClass} sm:w-48`}
            placeholder="Author name"
            value={row.author}
            onChange={(e) => update(i, { author: e.target.value })}
          />
          <textarea
            className={`${inputClass} flex-1`}
            placeholder="Quote"
            value={row.quote}
            onChange={(e) => update(i, { quote: e.target.value })}
          />
          <Button variant="ghost" size="md" onClick={() => removeRow(i)}>
            Remove
          </Button>
        </div>
      ))}
      <div className="flex items-center gap-3">
        <Button variant="secondary" size="md" onClick={addRow}>
          Add testimonial
        </Button>
        <Button size="md" onClick={save} disabled={saving}>
          {saving ? "Saving…" : "Save testimonials"}
        </Button>
        {saved ? (
          <span className="text-sm text-[var(--color-success)]">Saved.</span>
        ) : null}
      </div>
    </div>
  );
}
