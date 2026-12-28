"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface Banner {
  id: string;
  title: string;
  subtitle: string | null;
  imageUrl: string | null;
  linkUrl: string | null;
  placement: "HERO" | "ANNOUNCEMENT" | "PROMO";
  startsAt: string | null;
  endsAt: string | null;
  isActive: boolean;
  sortOrder: number;
}

const inputClass =
  "w-full rounded-[var(--radius-brand)] border border-[var(--color-cocoa-medium)]/30 bg-[var(--color-cream-bg)] px-3 py-2 text-sm";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="font-medium text-[var(--color-cocoa-dark)]">{label}</span>
      {children}
    </label>
  );
}

function emptyDraft(): Omit<Banner, "id"> {
  return {
    title: "",
    subtitle: "",
    imageUrl: "",
    linkUrl: "",
    placement: "HERO",
    startsAt: "",
    endsAt: "",
    isActive: true,
    sortOrder: 0,
  };
}

export function BannersManager({ banners: initial }: { banners: Banner[] }) {
  const [banners, setBanners] = useState(initial);
  const [draft, setDraft] = useState(emptyDraft());
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function createBanner() {
    setError(null);
    if (!draft.title.trim()) {
      setError("Title is required.");
      return;
    }
    setCreating(true);
    try {
      const res = await fetch("/api/admin/banners", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: draft.title,
          subtitle: draft.subtitle || null,
          imageUrl: draft.imageUrl || null,
          linkUrl: draft.linkUrl || null,
          placement: draft.placement,
          startsAt: draft.startsAt ? new Date(draft.startsAt).toISOString() : null,
          endsAt: draft.endsAt ? new Date(draft.endsAt).toISOString() : null,
          isActive: draft.isActive,
          sortOrder: draft.sortOrder,
        }),
      });
      if (!res.ok) throw new Error("Could not create banner.");
      const { banner } = await res.json();
      setBanners((prev) => [...prev, banner]);
      setDraft(emptyDraft());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create banner.");
    } finally {
      setCreating(false);
    }
  }

  async function toggleActive(banner: Banner) {
    const res = await fetch(`/api/admin/banners/${banner.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !banner.isActive }),
    });
    if (!res.ok) return;
    const { banner: updated } = await res.json();
    setBanners((prev) => prev.map((b) => (b.id === banner.id ? updated : b)));
  }

  async function remove(id: string) {
    if (!window.confirm("Delete this banner? This cannot be undone.")) return;
    const res = await fetch(`/api/admin/banners/${id}`, { method: "DELETE" });
    if (!res.ok) return;
    setBanners((prev) => prev.filter((b) => b.id !== id));
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="rounded-[var(--radius-brand)] border border-[var(--color-cocoa-medium)]/20 bg-white p-4">
        <h3 className="mb-3 text-sm font-semibold text-[var(--color-cocoa-dark)]">
          Add banner
        </h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Title">
            <input
              className={inputClass}
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            />
          </Field>
          <Field label="Placement">
            <select
              className={inputClass}
              value={draft.placement}
              onChange={(e) =>
                setDraft({ ...draft, placement: e.target.value as Banner["placement"] })
              }
            >
              <option value="HERO">Hero</option>
              <option value="ANNOUNCEMENT">Announcement</option>
              <option value="PROMO">Promo</option>
            </select>
          </Field>
          <Field label="Subtitle">
            <input
              className={inputClass}
              value={draft.subtitle ?? ""}
              onChange={(e) => setDraft({ ...draft, subtitle: e.target.value })}
            />
          </Field>
          <Field label="Image URL">
            <input
              className={inputClass}
              value={draft.imageUrl ?? ""}
              onChange={(e) => setDraft({ ...draft, imageUrl: e.target.value })}
            />
          </Field>
          <Field label="Link URL">
            <input
              className={inputClass}
              value={draft.linkUrl ?? ""}
              onChange={(e) => setDraft({ ...draft, linkUrl: e.target.value })}
            />
          </Field>
          <Field label="Sort order">
            <input
              type="number"
              className={inputClass}
              value={draft.sortOrder}
              onChange={(e) => setDraft({ ...draft, sortOrder: Number(e.target.value) })}
            />
          </Field>
          <Field label="Starts at (optional)">
            <input
              type="datetime-local"
              className={inputClass}
              value={draft.startsAt ?? ""}
              onChange={(e) => setDraft({ ...draft, startsAt: e.target.value })}
            />
          </Field>
          <Field label="Ends at (optional)">
            <input
              type="datetime-local"
              className={inputClass}
              value={draft.endsAt ?? ""}
              onChange={(e) => setDraft({ ...draft, endsAt: e.target.value })}
            />
          </Field>
        </div>
        {error ? <p className="mt-2 text-sm text-[var(--color-error)]">{error}</p> : null}
        <div className="mt-3">
          <Button size="md" onClick={createBanner} disabled={creating}>
            {creating ? "Adding…" : "Add banner"}
          </Button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-[var(--radius-brand)] border border-[var(--color-cocoa-medium)]/20 bg-white">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-[var(--color-cream-bg)] text-left">
            <tr>
              <th className="px-3 py-2">Title</th>
              <th className="px-3 py-2">Placement</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2">Window</th>
              <th className="px-3 py-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {banners.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="px-3 py-6 text-center text-[var(--color-cocoa-medium)]"
                >
                  No banners yet.
                </td>
              </tr>
            ) : (
              banners.map((banner) => (
                <tr
                  key={banner.id}
                  className="border-t border-[var(--color-cocoa-medium)]/10"
                >
                  <td className="px-3 py-2">{banner.title}</td>
                  <td className="px-3 py-2">{banner.placement}</td>
                  <td className="px-3 py-2">
                    <Badge tone={banner.isActive ? "success" : "neutral"}>
                      {banner.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </td>
                  <td className="px-3 py-2 text-xs text-[var(--color-cocoa-medium)]">
                    {banner.startsAt
                      ? new Date(banner.startsAt).toLocaleDateString()
                      : "—"}
                    {" → "}
                    {banner.endsAt ? new Date(banner.endsAt).toLocaleDateString() : "—"}
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex gap-2">
                      <Button
                        variant="ghost"
                        size="md"
                        onClick={() => toggleActive(banner)}
                      >
                        {banner.isActive ? "Deactivate" : "Activate"}
                      </Button>
                      <Button variant="ghost" size="md" onClick={() => remove(banner.id)}>
                        Delete
                      </Button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
