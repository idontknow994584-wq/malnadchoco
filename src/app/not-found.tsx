import Link from "next/link";

// Root-level catch-all for any URL that doesn't match a route at all.
// The (store) route group's own not-found.tsx handles notFound() calls
// thrown from within storefront pages (it renders with the header/footer);
// this one is a minimal fallback with no layout dependency.
export default function RootNotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-4xl font-semibold">Page not found</h1>
      <p className="max-w-md text-sm opacity-70">
        The page you&apos;re looking for doesn&apos;t exist or may have moved.
      </p>
      <Link href="/" className="underline underline-offset-4">
        Back to home
      </Link>
    </main>
  );
}
