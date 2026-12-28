export function SearchBox({ defaultValue }: { defaultValue?: string }) {
  return (
    <form action="/search" method="get" className="w-full max-w-md">
      <label htmlFor="q" className="sr-only">
        Search products
      </label>
      <input
        id="q"
        type="search"
        name="q"
        defaultValue={defaultValue}
        placeholder="Search chocolates..."
        className="w-full rounded-[var(--radius-brand)] border border-[var(--color-cocoa-dark)]/20 px-4 py-2 text-sm focus:outline focus:outline-2 focus:outline-[var(--color-gold-accent)]"
      />
    </form>
  );
}
