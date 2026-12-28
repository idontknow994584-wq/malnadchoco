import { type ReactNode } from "react";

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-[var(--radius-brand)] border border-dashed border-[var(--color-cocoa-dark)]/20 px-6 py-16 text-center">
      <h2 className="text-lg font-semibold text-[var(--color-ink-text)]">{title}</h2>
      {description && (
        <p className="max-w-md text-sm text-[var(--color-ink-text)]/70">{description}</p>
      )}
      {action}
    </div>
  );
}
