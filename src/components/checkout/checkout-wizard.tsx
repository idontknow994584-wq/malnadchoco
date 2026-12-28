"use client";

import Script from "next/script";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { formatPaise } from "@/lib/money";

interface PickupLocation {
  id: string;
  name: string;
  address: string;
}

interface SlotAvailability {
  id: string;
  startTime: string;
  endTime: string;
  remaining: number;
}

type Step = "contact" | "pickup" | "review";

export function CheckoutWizard({
  totalPaise,
  locations,
  brandName,
}: {
  totalPaise: number;
  locations: PickupLocation[];
  brandName: string;
}) {
  const router = useRouter();
  const [step, setStep] = useState<Step>("contact");

  // Step 1: contact
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");

  // Step 2: pickup
  const [locationId, setLocationId] = useState(locations[0]?.id ?? "");
  const [dates, setDates] = useState<string[]>([]);
  const [date, setDate] = useState<string | null>(null);
  const [slots, setSlots] = useState<SlotAvailability[]>([]);
  const [startTime, setStartTime] = useState<string | null>(null);
  const [loadingDates, setLoadingDates] = useState(false);
  const [loadingSlots, setLoadingSlots] = useState(false);

  // Step 3: review/submit
  const [agreed, setAgreed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (step !== "pickup" || !locationId) return;
    let cancelled = false;

    async function loadDates() {
      setLoadingDates(true);
      setDate(null);
      setSlots([]);
      setStartTime(null);
      try {
        const response = await fetch(`/api/pickup/dates?locationId=${locationId}`);
        const data = await response.json();
        if (!cancelled) setDates(data.dates ?? []);
      } finally {
        if (!cancelled) setLoadingDates(false);
      }
    }

    loadDates();
    return () => {
      cancelled = true;
    };
  }, [step, locationId]);

  useEffect(() => {
    if (!date || !locationId) return;
    let cancelled = false;

    async function loadSlots() {
      setLoadingSlots(true);
      setStartTime(null);
      try {
        const response = await fetch(
          `/api/pickup/slots?locationId=${locationId}&date=${date}`,
        );
        const data = await response.json();
        if (!cancelled) setSlots(data.slots ?? []);
      } finally {
        if (!cancelled) setLoadingSlots(false);
      }
    }

    loadSlots();
    return () => {
      cancelled = true;
    };
  }, [date, locationId]);

  const phoneValid = /^(\+?91)?[6-9]\d{9}$/.test(phone.trim());
  const contactValid = name.trim().length > 0 && /\S+@\S+\.\S+/.test(email) && phoneValid;
  const pickupValid = Boolean(locationId && date && startTime);

  function openRazorpayCheckout(params: {
    razorpayOrderId: string;
    keyId: string;
    amountPaise: number;
    accessToken: string;
    prefillName?: string;
    prefillEmail?: string;
    prefillContact?: string;
  }) {
    if (!window.Razorpay) {
      setError("Payment couldn't load. Please refresh and try again.");
      setSubmitting(false);
      return;
    }

    const razorpay = new window.Razorpay({
      key: params.keyId,
      order_id: params.razorpayOrderId,
      amount: params.amountPaise,
      currency: "INR",
      name: brandName,
      description: "Chocolate order",
      prefill: {
        name: params.prefillName,
        email: params.prefillEmail,
        contact: params.prefillContact,
      },
      theme: { color: "#3B2314" },
      handler: async (response) => {
        try {
          const verifyResponse = await fetch("/api/payments/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(response),
          });
          if (!verifyResponse.ok) {
            const body = await verifyResponse.json().catch(() => null);
            throw new Error(body?.error?.message ?? "Payment verification failed.");
          }
          router.push(`/orders/${params.accessToken}`);
        } catch (err) {
          setError(
            err instanceof Error
              ? err.message
              : "Payment succeeded but couldn't be confirmed — check your order status page.",
          );
          setSubmitting(false);
        }
      },
      modal: {
        ondismiss: () => {
          setError(
            "Payment window closed. You can try again while your reservation holds.",
          );
          setSubmitting(false);
        },
      },
    });
    razorpay.open();
  }

  async function submitOrder() {
    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer: { name, email, phone, notes: notes || undefined },
          pickup: { locationId, date, startTime },
        }),
      });
      const body = await response.json();
      if (!response.ok) {
        throw new Error(
          body?.error?.message ?? "Couldn't create your order. Please try again.",
        );
      }
      openRazorpayCheckout({
        razorpayOrderId: body.razorpayOrderId,
        keyId: body.keyId,
        amountPaise: body.totalPaise,
        accessToken: body.accessToken,
        prefillName: name,
        prefillEmail: email,
        prefillContact: phone,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <Script
        src="https://checkout.razorpay.com/v1/checkout.js"
        strategy="afterInteractive"
      />
      <ol className="mb-8 flex items-center gap-4 text-sm">
        {(["contact", "pickup", "review"] as Step[]).map((s, i) => (
          <li
            key={s}
            className={`flex items-center gap-2 ${step === s ? "font-semibold text-[var(--color-cocoa-dark)]" : "text-[var(--color-ink-text)]/70"}`}
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full border border-current text-xs">
              {i + 1}
            </span>
            {s === "contact" ? "Contact" : s === "pickup" ? "Pickup" : "Review & Pay"}
          </li>
        ))}
      </ol>

      {step === "contact" && (
        <div className="flex flex-col gap-4">
          <div>
            <label htmlFor="name" className="mb-1 block text-sm font-medium">
              Name
            </label>
            <input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full rounded-[var(--radius-brand)] border border-[var(--color-cocoa-dark)]/20 px-3 py-2 text-sm"
            />
          </div>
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
              className="w-full rounded-[var(--radius-brand)] border border-[var(--color-cocoa-dark)]/20 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="phone" className="mb-1 block text-sm font-medium">
              Phone (10-digit Indian mobile)
            </label>
            <input
              id="phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91XXXXXXXXXX"
              required
              className="w-full rounded-[var(--radius-brand)] border border-[var(--color-cocoa-dark)]/20 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="notes" className="mb-1 block text-sm font-medium">
              Order notes (optional)
            </label>
            <textarea
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              className="w-full rounded-[var(--radius-brand)] border border-[var(--color-cocoa-dark)]/20 px-3 py-2 text-sm"
            />
          </div>
          <Button
            disabled={!contactValid}
            onClick={() => setStep("pickup")}
            className="self-start"
          >
            Continue to Pickup
          </Button>
        </div>
      )}

      {step === "pickup" && (
        <div className="flex flex-col gap-5">
          {locations.length > 1 && (
            <div>
              <h2 className="mb-2 text-sm font-semibold">Location</h2>
              <div className="flex flex-wrap gap-2">
                {locations.map((loc) => (
                  <button
                    key={loc.id}
                    type="button"
                    onClick={() => setLocationId(loc.id)}
                    className={`rounded-full border px-3 py-1.5 text-sm ${locationId === loc.id ? "border-[var(--color-cocoa-dark)] bg-[var(--color-cocoa-dark)] text-white" : "border-[var(--color-cocoa-dark)]/20"}`}
                  >
                    {loc.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <h2 className="mb-2 text-sm font-semibold">Date</h2>
            {loadingDates ? (
              <p className="text-sm text-[var(--color-ink-text)]/60">Loading dates...</p>
            ) : dates.length === 0 ? (
              <p className="text-sm text-[var(--color-ink-text)]/60">
                No bookable dates right now.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {dates.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDate(d)}
                    className={`rounded-[var(--radius-brand)] border px-3 py-1.5 text-sm ${date === d ? "border-[var(--color-cocoa-dark)] bg-[var(--color-cocoa-dark)] text-white" : "border-[var(--color-cocoa-dark)]/20"}`}
                  >
                    {new Date(`${d}T00:00:00`).toLocaleDateString("en-IN", {
                      weekday: "short",
                      day: "numeric",
                      month: "short",
                    })}
                  </button>
                ))}
              </div>
            )}
          </div>

          {date && (
            <div>
              <h2 className="mb-2 text-sm font-semibold">Time slot</h2>
              {loadingSlots ? (
                <p className="text-sm text-[var(--color-ink-text)]/60">
                  Loading slots...
                </p>
              ) : slots.length === 0 ? (
                <p className="text-sm text-[var(--color-ink-text)]/60">
                  No slots available on this date.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {slots.map((slot) => (
                    <button
                      key={slot.id}
                      type="button"
                      disabled={slot.remaining <= 0}
                      onClick={() => setStartTime(slot.startTime)}
                      className={`rounded-[var(--radius-brand)] border px-3 py-1.5 text-sm disabled:cursor-not-allowed disabled:opacity-40 ${startTime === slot.startTime ? "border-[var(--color-cocoa-dark)] bg-[var(--color-cocoa-dark)] text-white" : "border-[var(--color-cocoa-dark)]/20"}`}
                    >
                      {slot.startTime}–{slot.endTime}
                      <span className="block text-xs opacity-70">
                        {slot.remaining > 0 ? `${slot.remaining} left` : "Full"}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="flex gap-3">
            <Button variant="secondary" onClick={() => setStep("contact")}>
              Back
            </Button>
            <Button disabled={!pickupValid} onClick={() => setStep("review")}>
              Continue to Review
            </Button>
          </div>
        </div>
      )}

      {step === "review" && (
        <div className="flex flex-col gap-5">
          <div className="rounded-[var(--radius-brand)] bg-white p-4 text-sm shadow-[var(--shadow-brand)]">
            <p>
              <strong>{name}</strong> · {phone} · {email}
            </p>
            <p className="mt-1">
              Pickup on {date} at {startTime}
            </p>
            <p className="mt-2 text-lg font-semibold text-[var(--color-cocoa-dark)]">
              Total: {formatPaise(totalPaise)}
            </p>
          </div>

          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
              className="mt-0.5"
            />
            <span>
              I agree to the{" "}
              <a href="/terms" target="_blank" className="underline">
                Terms
              </a>{" "}
              and{" "}
              <a href="/refund-policy" target="_blank" className="underline">
                Refund Policy
              </a>
              .
            </span>
          </label>

          {error && (
            <p role="alert" className="text-sm text-[var(--color-error)]">
              {error}
            </p>
          )}

          <div className="flex gap-3">
            <Button
              variant="secondary"
              onClick={() => setStep("pickup")}
              disabled={submitting}
            >
              Back
            </Button>
            <Button disabled={!agreed || submitting} onClick={submitOrder}>
              {submitting ? "Placing order..." : `Pay ${formatPaise(totalPaise)}`}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
