export function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-[var(--radius-brand)] bg-[var(--color-cocoa-dark)]/10 ${className}`}
      aria-hidden="true"
    />
  );
}
