export function PriceFilterForm({
  basePath,
  current,
}: {
  basePath: string;
  current: { category?: string; dietary?: string; sort?: string; q?: string };
}) {
  return (
    <form action={basePath} method="get" className="flex flex-col gap-2 text-sm">
      <h2 className="font-semibold text-[var(--color-ink-text)]">Price range (₹)</h2>
      {current.category && (
        <input type="hidden" name="category" value={current.category} />
      )}
      {current.dietary && <input type="hidden" name="dietary" value={current.dietary} />}
      {current.sort && <input type="hidden" name="sort" value={current.sort} />}
      {current.q && <input type="hidden" name="q" value={current.q} />}
      <div className="flex items-center gap-2">
        <input
          type="number"
          name="minPrice"
          min={0}
          placeholder="Min"
          className="w-20 rounded-[var(--radius-brand)] border border-[var(--color-cocoa-dark)]/20 px-2 py-1"
        />
        <span>–</span>
        <input
          type="number"
          name="maxPrice"
          min={0}
          placeholder="Max"
          className="w-20 rounded-[var(--radius-brand)] border border-[var(--color-cocoa-dark)]/20 px-2 py-1"
        />
        <button
          type="submit"
          className="rounded-[var(--radius-brand)] bg-[var(--color-cocoa-dark)] px-3 py-1 text-white"
        >
          Apply
        </button>
      </div>
    </form>
  );
}
