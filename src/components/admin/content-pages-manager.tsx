"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

interface ContentPageRow {
  slug: string;
  title: string;
  bodyMarkdown: string;
}

const PAGE_LABELS: Record<string, string> = {
  about: "About us",
  terms: "Terms & conditions",
  "privacy-policy": "Privacy policy",
  "refund-policy": "Refund policy",
  "cancellation-policy": "Cancellation policy",
};

const inputClass =
  "w-full rounded-[var(--radius-brand)] border border-[var(--color-cocoa-medium)]/30 bg-[var(--color-cream-bg)] px-3 py-2 text-sm";

export function ContentPagesManager({ pages: initial }: { pages: ContentPageRow[] }) {
  const [pages, setPages] = useState(initial);
  const [activeSlug, setActiveSlug] = useState(initial[0]?.slug ?? "");
  const [saving, setSaving] = useState(false);
  const [savedSlug, setSavedSlug] = useState<string | null>(null);

  const active = pages.find((p) => p.slug === activeSlug);

  function update(slug: string, patch: Partial<ContentPageRow>) {
    setPages((prev) => prev.map((p) => (p.slug === slug ? { ...p, ...patch } : p)));
  }

  async function save() {
    if (!active) return;
    setSaving(true);
    setSavedSlug(null);
    try {
      const res = await fetch(`/api/admin/content/pages/${active.slug}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: active.title, bodyMarkdown: active.bodyMarkdown }),
      });
      if (res.ok) setSavedSlug(active.slug);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-4 sm:flex-row">
      <div className="flex shrink-0 flex-col gap-1 sm:w-48">
        {pages.map((page) => (
          <button
            key={page.slug}
            type="button"
            onClick={() => setActiveSlug(page.slug)}
            className={`rounded-[var(--radius-brand)] px-3 py-2 text-left text-sm ${
              page.slug === activeSlug
                ? "bg-[var(--color-cocoa-dark)] text-[var(--color-cream-bg)]"
                : "hover:bg-[var(--color-cream-bg)]"
            }`}
          >
            {PAGE_LABELS[page.slug] ?? page.slug}
          </button>
        ))}
      </div>
      {active ? (
        <div className="flex flex-1 flex-col gap-3">
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium text-[var(--color-cocoa-dark)]">Page title</span>
            <input
              className={inputClass}
              value={active.title}
              onChange={(e) => update(active.slug, { title: e.target.value })}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium text-[var(--color-cocoa-dark)]">
              Body (Markdown)
            </span>
            <textarea
              className={`${inputClass} min-h-[280px] font-mono text-xs`}
              value={active.bodyMarkdown}
              onChange={(e) => update(active.slug, { bodyMarkdown: e.target.value })}
            />
          </label>
          <div className="flex items-center gap-3">
            <Button size="md" onClick={save} disabled={saving}>
              {saving ? "Saving…" : "Save page"}
            </Button>
            {savedSlug === active.slug ? (
              <span className="text-sm text-[var(--color-success)]">Saved.</span>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
