"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";

export function RetryPaymentButton({
  accessToken,
  brandName,
  customerName,
  customerEmail,
  customerPhone,
}: {
  accessToken: string;
  brandName: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
}) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function retry() {
    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch("/api/payments/retry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accessToken }),
      });
      const body = await response.json();
      if (!response.ok)
        throw new Error(body?.error?.message ?? "Couldn't start payment.");

      if (!window.Razorpay)
        throw new Error("Payment couldn't load. Please refresh and try again.");

      const razorpay = new window.Razorpay({
        key: body.keyId,
        order_id: body.razorpayOrderId,
        amount: body.amountPaise,
        currency: "INR",
        name: brandName,
        prefill: { name: customerName, email: customerEmail, contact: customerPhone },
        theme: { color: "#3B2314" },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          const verifyResponse = await fetch("/api/payments/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(response),
          });
          if (verifyResponse.ok) {
            router.refresh();
          } else {
            setError("Payment verification failed.");
          }
          setSubmitting(false);
        },
        modal: { ondismiss: () => setSubmitting(false) },
      });
      razorpay.open();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <Button onClick={retry} disabled={submitting}>
        {submitting ? "Opening payment..." : "Pay now"}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-[var(--color-error)]">
          {error}
        </p>
      )}
    </div>
  );
}
