"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function StoreError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="font-[family-name:var(--font-heading)] text-3xl font-semibold text-[var(--color-ink-text)]">
        Something went wrong
      </h1>
      <p className="max-w-md text-sm text-[var(--color-ink-text)]/70">
        We hit an unexpected error loading this page. Please try again.
      </p>
      <Button onClick={() => reset()}>Try again</Button>
    </main>
  );
}
