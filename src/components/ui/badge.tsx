import { type ReactNode } from "react";

type BadgeTone = "neutral" | "success" | "warning" | "error";

const toneClasses: Record<BadgeTone, string> = {
  neutral:
    "bg-[var(--color-cream-bg)] text-[var(--color-cocoa-dark)] border-[var(--color-cocoa-medium)]/20",
  success:
    "bg-[var(--color-success)]/10 text-[var(--color-success)] border-[var(--color-success)]/30",
  warning:
    "bg-[var(--color-warning)]/10 text-[var(--color-warning)] border-[var(--color-warning)]/30",
  error:
    "bg-[var(--color-error)]/10 text-[var(--color-error)] border-[var(--color-error)]/30",
};

export function Badge({
  tone = "neutral",
  children,
}: {
  tone?: BadgeTone;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${toneClasses[tone]}`}
    >
      {children}
    </span>
  );
}
