"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface Props {
  orderId: string;
  orderStatus: string;
  paymentStatus: string;
  hasFailedConfirmationEmail: boolean;
}

const NEXT_STATUS: Record<string, { label: string; value: string } | undefined> = {
  CONFIRMED: { label: "Mark as preparing", value: "PREPARING" },
  PREPARING: { label: "Mark as ready for pickup", value: "READY_FOR_PICKUP" },
  READY_FOR_PICKUP: { label: "Mark as collected", value: "COLLECTED" },
};

const CANCELLABLE = new Set(["CONFIRMED", "PREPARING", "READY_FOR_PICKUP"]);

export function OrderActionPanel({
  orderId,
  orderStatus,
  paymentStatus,
  hasFailedConfirmationEmail,
}: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState("");

  async function post(url: string, body: unknown) {
    setBusy(true);
    setError(null);
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setError(data.error?.message ?? "Something went wrong.");
      return false;
    }
    router.refresh();
    return true;
  }

  const next = NEXT_STATUS[orderStatus];

  return (
    <div className="space-y-4 rounded-[var(--radius-brand)] bg-white p-5 shadow-[var(--shadow-brand)]">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--color-ink-text)]/60">
        Actions
      </h2>

      {error && <p className="text-sm text-[var(--color-error)]">{error}</p>}

      <div className="flex flex-wrap gap-3">
        {next && (
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              void post(`/api/admin/orders/${orderId}/status`, { toStatus: next.value })
            }
            className="rounded-full bg-[var(--color-cocoa-dark)] px-5 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            {next.label}
          </button>
        )}

        {CANCELLABLE.has(orderStatus) && (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              const reason = window.prompt("Reason for cancelling this order?");
              if (reason) void post(`/api/admin/orders/${orderId}/cancel`, { reason });
            }}
            className="rounded-full border border-[var(--color-error)] px-5 py-2 text-sm font-semibold text-[var(--color-error)] disabled:opacity-50"
          >
            Cancel + refund
          </button>
        )}

        {orderStatus === "CANCELLED" && paymentStatus === "SUCCESS" && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void post(`/api/admin/orders/${orderId}/retry-refund`, {})}
            className="rounded-full border border-[var(--color-error)] px-5 py-2 text-sm font-semibold text-[var(--color-error)] disabled:opacity-50"
          >
            Retry failed refund
          </button>
        )}

        {hasFailedConfirmationEmail && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void post(`/api/admin/orders/${orderId}/resend-email`, {})}
            className="rounded-full border border-[var(--color-cocoa-dark)]/30 px-5 py-2 text-sm font-semibold text-[var(--color-cocoa-dark)] disabled:opacity-50"
          >
            Resend confirmation email
          </button>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!note.trim()) return;
          void post(`/api/admin/orders/${orderId}/note`, { note }).then((ok) => {
            if (ok) setNote("");
          });
        }}
        className="flex gap-2"
      >
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Add an internal note"
          className="flex-1 rounded-[var(--radius-brand)] border border-[var(--color-cocoa-dark)]/20 px-3 py-2 text-sm"
        />
        <button
          type="submit"
          disabled={busy || !note.trim()}
          className="rounded-full border border-[var(--color-cocoa-dark)]/30 px-4 py-2 text-sm font-medium text-[var(--color-cocoa-dark)] disabled:opacity-50"
        >
          Add
        </button>
      </form>
    </div>
  );
}
