"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { formatPaise } from "@/lib/money";

interface OrderSummary {
  id: string;
  orderNumber: string;
  customerName: string;
  orderStatus: string;
  pickupLocationName: string;
  pickupDate: string;
  pickupStart: string;
  pickupEnd: string;
  items: { name: string; variant: string; quantity: number }[];
  totalPaise: number;
}

export function PickupRedeemPanel({
  order,
  isOwner,
  onChanged,
}: {
  order: OrderSummary;
  /** Reversing a collection is OWNER-only (Build Spec Section 15.3); the server enforces this regardless, but a MANAGER/STAFF viewer shouldn't see a button that will just 403. */
  isOwner: boolean;
  /** Called after a successful redeem/reverse, for callers (e.g. the scan form) that hold their own copy of `order` state instead of a server component router.refresh() can reload. */
  onChanged?: () => void;
}) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "working" | "done" | "error">("idle");
  const [message, setMessage] = useState<string | null>(null);

  async function handleRedeem() {
    setState("working");
    setMessage(null);
    const res = await fetch("/api/admin/pickup/redeem", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId: order.id }),
    });
    const body = await res.json();
    if (!res.ok) {
      setState("error");
      setMessage(body.error?.message ?? "Couldn't mark this order collected.");
      return;
    }
    setState("done");
    router.refresh();
    onChanged?.();
  }

  async function handleReverse() {
    const reason = window.prompt("Reason for reversing this collection?");
    if (!reason) return;
    setState("working");
    setMessage(null);
    const res = await fetch("/api/admin/pickup/reverse", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId: order.id, reason }),
    });
    const body = await res.json();
    if (!res.ok) {
      setState("error");
      setMessage(body.error?.message ?? "Couldn't reverse this collection.");
      return;
    }
    setState("idle");
    router.refresh();
    onChanged?.();
  }

  return (
    <div className="rounded-[var(--radius-brand)] bg-white p-6 shadow-[var(--shadow-brand)]">
      <p className="text-sm text-[var(--color-ink-text)]/60">Order</p>
      <h1 className="text-2xl font-semibold text-[var(--color-cocoa-dark)]">
        {order.orderNumber}
      </h1>
      <p className="mt-1 text-[var(--color-ink-text)]">{order.customerName}</p>

      <div className="mt-4 rounded-[var(--radius-brand)] bg-[var(--color-cream-bg)] p-4">
        <p className="text-sm font-medium text-[var(--color-cocoa-dark)]">
          {order.pickupLocationName} — {order.pickupDate}, {order.pickupStart}–
          {order.pickupEnd}
        </p>
        <ul className="mt-2 space-y-1 text-sm text-[var(--color-ink-text)]/80">
          {order.items.map((item) => (
            <li key={`${item.name}-${item.variant}`}>
              {item.name} ({item.variant}) × {item.quantity}
            </li>
          ))}
        </ul>
        <p className="mt-2 font-medium text-[var(--color-cocoa-dark)]">
          {formatPaise(order.totalPaise)}
        </p>
      </div>

      <p className="mt-4 text-sm">
        Status: <span className="font-medium">{order.orderStatus}</span>
      </p>

      {message && (
        <p
          className={`mt-3 text-sm ${state === "error" ? "text-[var(--color-error)]" : "text-[var(--color-success)]"}`}
        >
          {message}
        </p>
      )}

      <div className="mt-5 flex gap-3">
        {order.orderStatus === "READY_FOR_PICKUP" && (
          <button
            type="button"
            onClick={handleRedeem}
            disabled={state === "working"}
            className="rounded-full bg-[var(--color-cocoa-dark)] px-6 py-3 text-sm font-semibold text-white disabled:opacity-50"
          >
            {state === "working" ? "Marking collected…" : "Mark as collected"}
          </button>
        )}
        {order.orderStatus === "COLLECTED" && isOwner && (
          <button
            type="button"
            onClick={handleReverse}
            disabled={state === "working"}
            className="rounded-full border border-[var(--color-cocoa-dark)]/30 px-6 py-3 text-sm font-semibold text-[var(--color-cocoa-dark)] disabled:opacity-50"
          >
            Undo collection
          </button>
        )}
        {order.orderStatus === "COLLECTED" && !isOwner && (
          <p className="text-sm text-[var(--color-ink-text)]/60">
            This order was collected. Only the owner can undo a collection.
          </p>
        )}
        {order.orderStatus !== "READY_FOR_PICKUP" &&
          order.orderStatus !== "COLLECTED" && (
            <p className="text-sm text-[var(--color-ink-text)]/60">
              This order isn&apos;t ready for pickup yet — nothing to redeem.
            </p>
          )}
      </div>
    </div>
  );
}
