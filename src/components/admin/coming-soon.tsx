export function ComingSoon({ title, milestone }: { title: string; milestone: string }) {
  return (
    <div>
      <h1 className="mb-4 font-[family-name:var(--font-heading)] text-2xl font-semibold text-[var(--color-ink-text)]">
        {title}
      </h1>
      <p className="text-sm text-[var(--color-ink-text)]/60">
        This section is built in {milestone}.
      </p>
    </div>
  );
}
