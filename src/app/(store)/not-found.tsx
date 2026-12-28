import { LinkButton } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="font-[family-name:var(--font-heading)] text-4xl font-semibold text-[var(--color-ink-text)]">
        Page not found
      </h1>
      <p className="max-w-md text-sm text-[var(--color-ink-text)]/70">
        The page you&apos;re looking for doesn&apos;t exist or may have moved.
      </p>
      <LinkButton href="/">Back to home</LinkButton>
    </main>
  );
}
