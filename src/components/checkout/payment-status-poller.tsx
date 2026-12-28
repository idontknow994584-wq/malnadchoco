"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * Build Spec Section 11.5: the webhook may confirm the order before the
 * browser's own verify call returns, so a page that lands here still
 * PENDING_PAYMENT polls briefly in case confirmation is already on its way.
 */
export function PaymentStatusPoller({
  token,
  orderStatus,
}: {
  token: string;
  orderStatus: string;
}) {
  const router = useRouter();

  useEffect(() => {
    if (orderStatus !== "PENDING_PAYMENT") return;
    let cancelled = false;
    let attempts = 0;

    const interval = setInterval(async () => {
      attempts += 1;
      if (attempts > 15 || cancelled) {
        clearInterval(interval);
        return;
      }
      const response = await fetch(`/api/orders/${token}`);
      if (!response.ok) return;
      const data = await response.json();
      if (data.orderStatus !== "PENDING_PAYMENT") {
        clearInterval(interval);
        router.refresh();
      }
    }, 2000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [token, orderStatus, router]);

  return null;
}
