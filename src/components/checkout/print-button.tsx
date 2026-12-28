"use client";

export function PrintButton() {
  return (
    <button
      onClick={() => window.print()}
      className="rounded-[var(--radius-brand)] bg-[var(--color-cocoa-dark)] px-4 py-2 text-sm text-white"
    >
      Print / Save as PDF
    </button>
  );
}
