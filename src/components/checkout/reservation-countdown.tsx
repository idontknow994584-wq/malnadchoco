"use client";

import { useEffect, useState } from "react";

export function ReservationCountdown({ expiresAt }: { expiresAt: string }) {
  const [remainingMs, setRemainingMs] = useState(
    () => new Date(expiresAt).getTime() - Date.now(),
  );

  useEffect(() => {
    const interval = setInterval(() => {
      setRemainingMs(new Date(expiresAt).getTime() - Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, [expiresAt]);

  if (remainingMs <= 0) {
    return (
      <p role="status" className="font-medium text-[var(--color-error)]">
        Your reservation has expired. Stock and your pickup slot have been released.
      </p>
    );
  }

  const minutes = Math.floor(remainingMs / 60000);
  const seconds = Math.floor((remainingMs % 60000) / 1000);

  return (
    <p
      role="status"
      aria-live="polite"
      className="font-medium text-[var(--color-cocoa-dark)]"
    >
      Reservation holds for {minutes}:{seconds.toString().padStart(2, "0")} more
    </p>
  );
}
