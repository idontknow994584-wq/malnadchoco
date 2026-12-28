export function StatCard({
  label,
  value,
  tone = "neutral",
}: {
  label: string;
  value: string | number;
  tone?: "neutral" | "warning";
}) {
  return (
    <div
      className={`rounded-[var(--radius-brand)] bg-white p-4 shadow-[var(--shadow-brand)] ${tone === "warning" ? "border border-[var(--color-warning)]" : ""}`}
    >
      <p className="text-xs uppercase tracking-wide text-[var(--color-ink-text)]/70">
        {label}
      </p>
      <p className="mt-1 text-2xl font-semibold text-[var(--color-cocoa-dark)]">
        {value}
      </p>
    </div>
  );
}
