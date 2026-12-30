"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { paiseToRupees, rupeesToPaise } from "@/lib/money";
import type { PublicSettings } from "@/services/content.service";

const EMAIL_TOGGLE_LABELS: Record<string, string> = {
  ORDER_PREPARING: "Order is being prepared",
  ORDER_READY: "Order ready for pickup",
  ORDER_CANCELLED: "Order cancelled",
  REFUND_INITIATED: "Refund initiated",
  REFUND_PROCESSED: "Refund processed",
  LATE_PAYMENT_REFUNDED: "Late payment auto-refunded",
  LOW_STOCK: "Low stock alert (to owner)",
  CONTACT_FORM: "Contact form submission (to owner)",
};

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-sm font-medium text-[var(--color-cocoa-dark)]">{label}</span>
      {children}
    </label>
  );
}

const inputClass =
  "w-full rounded-[var(--radius-brand)] border border-[var(--color-cocoa-dark)]/20 px-3 py-2 text-sm";

export function SettingsManager({ settings }: { settings: PublicSettings }) {
  const router = useRouter();
  const [form, setForm] = useState(settings);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function set<K extends keyof PublicSettings>(key: K, value: PublicSettings[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function save() {
    setSaving(true);
    setError(null);
    setMessage(null);
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const body = await res.json();
    setSaving(false);
    if (!res.ok) {
      setError(body.error?.message ?? "Couldn't save settings.");
      return;
    }
    setMessage("Settings saved.");
    router.refresh();
  }

  return (
    <div className="space-y-6">
      {error && <p className="text-sm text-[var(--color-error)]">{error}</p>}
      {message && <p className="text-sm text-[var(--color-success)]">{message}</p>}

      <section className="space-y-4 rounded-[var(--radius-brand)] bg-white p-5 shadow-[var(--shadow-brand)]">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--color-ink-text)]/60">
          Brand &amp; contact
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Brand name">
            <input
              className={inputClass}
              value={form.brandName}
              onChange={(e) => set("brandName", e.target.value)}
            />
          </Field>
          <Field label="Tagline">
            <input
              className={inputClass}
              value={form.tagline ?? ""}
              onChange={(e) => set("tagline", e.target.value || null)}
            />
          </Field>
          <Field label="Logo URL (root-relative path or absolute URL)">
            <input
              className={inputClass}
              value={form.logoUrl ?? ""}
              onChange={(e) => set("logoUrl", e.target.value || null)}
              placeholder="/brand/logo.png"
            />
          </Field>
          <Field label="Address">
            <input
              className={inputClass}
              value={form.address ?? ""}
              onChange={(e) => set("address", e.target.value || null)}
            />
          </Field>
          <Field label="Phone">
            <input
              className={inputClass}
              value={form.phone ?? ""}
              onChange={(e) => set("phone", e.target.value || null)}
            />
          </Field>
          <Field label="WhatsApp number (digits only, country code first)">
            <input
              className={inputClass}
              value={form.whatsappNumber ?? ""}
              onChange={(e) => set("whatsappNumber", e.target.value || null)}
            />
          </Field>
          <Field label="Business email">
            <input
              className={inputClass}
              value={form.email ?? ""}
              onChange={(e) => set("email", e.target.value || null)}
            />
          </Field>
          <Field label="Instagram URL">
            <input
              className={inputClass}
              value={form.instagramUrl ?? ""}
              onChange={(e) => set("instagramUrl", e.target.value || null)}
            />
          </Field>
          <Field label="Facebook URL">
            <input
              className={inputClass}
              value={form.facebookUrl ?? ""}
              onChange={(e) => set("facebookUrl", e.target.value || null)}
            />
          </Field>
        </div>
      </section>

      <section className="space-y-4 rounded-[var(--radius-brand)] bg-white p-5 shadow-[var(--shadow-brand)]">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--color-ink-text)]/60">
          Compliance
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="FSSAI license number">
            <input
              className={inputClass}
              value={form.fssaiNumber ?? ""}
              onChange={(e) => set("fssaiNumber", e.target.value || null)}
              placeholder="[PENDING — see docs/OPEN_INPUTS.md]"
            />
          </Field>
          <Field label="GSTIN">
            <input
              className={inputClass}
              value={form.gstin ?? ""}
              onChange={(e) => set("gstin", e.target.value || null)}
              placeholder="[PENDING — see docs/OPEN_INPUTS.md]"
            />
          </Field>
          <Field label="GST on invoices">
            <select
              className={inputClass}
              value={form.gstEnabled ? "on" : "off"}
              onChange={(e) => set("gstEnabled", e.target.value === "on")}
            >
              <option value="off">Off</option>
              <option value="on">On</option>
            </select>
          </Field>
        </div>
        <Field label="Allergen notice">
          <textarea
            className={inputClass}
            rows={3}
            value={form.allergenNotice}
            onChange={(e) => set("allergenNotice", e.target.value)}
          />
        </Field>
      </section>

      <section className="space-y-4 rounded-[var(--radius-brand)] bg-white p-5 shadow-[var(--shadow-brand)]">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--color-ink-text)]/60">
          Ordering &amp; pickup
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Minimum order (₹)">
            <input
              type="number"
              min={0}
              step="0.01"
              className={inputClass}
              value={paiseToRupees(form.minimumOrderPaise)}
              onChange={(e) =>
                set("minimumOrderPaise", rupeesToPaise(Number(e.target.value) || 0))
              }
            />
          </Field>
          <Field label="Max quantity per line item">
            <input
              type="number"
              min={1}
              max={999}
              className={inputClass}
              value={form.maxQuantityPerLine}
              onChange={(e) => set("maxQuantityPerLine", Number(e.target.value) || 1)}
            />
          </Field>
          <Field label="Pickup lead time (hours)">
            <input
              type="number"
              min={0}
              max={168}
              className={inputClass}
              value={form.pickupLeadTimeHours}
              onChange={(e) => set("pickupLeadTimeHours", Number(e.target.value) || 0)}
            />
          </Field>
          <Field label="Pickup booking window (days ahead)">
            <input
              type="number"
              min={1}
              max={90}
              className={inputClass}
              value={form.pickupBookingWindowDays}
              onChange={(e) =>
                set("pickupBookingWindowDays", Number(e.target.value) || 1)
              }
            />
          </Field>
          <Field label="Reservation hold (minutes)">
            <input
              type="number"
              min={1}
              max={120}
              className={inputClass}
              value={form.reservationMinutes}
              onChange={(e) => set("reservationMinutes", Number(e.target.value) || 1)}
            />
          </Field>
          <Field label="Maintenance mode">
            <select
              className={inputClass}
              value={form.maintenanceMode ? "on" : "off"}
              onChange={(e) => set("maintenanceMode", e.target.value === "on")}
            >
              <option value="off">Off — storefront open</option>
              <option value="on">On — storefront shows maintenance notice</option>
            </select>
          </Field>
        </div>
      </section>

      <section className="space-y-3 rounded-[var(--radius-brand)] bg-white p-5 shadow-[var(--shadow-brand)]">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--color-ink-text)]/60">
          Email notifications
        </h2>
        <div className="grid gap-2 sm:grid-cols-2">
          {Object.entries(EMAIL_TOGGLE_LABELS).map(([key, label]) => (
            <label key={key} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.emailToggles[key] ?? true}
                onChange={(e) =>
                  set("emailToggles", { ...form.emailToggles, [key]: e.target.checked })
                }
              />
              {label}
            </label>
          ))}
        </div>
      </section>

      <Button type="button" onClick={() => void save()} disabled={saving}>
        {saving ? "Saving…" : "Save settings"}
      </Button>
    </div>
  );
}
