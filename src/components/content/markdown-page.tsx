import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

/**
 * Renders owner-edited ContentPage markdown. react-markdown never injects
 * raw HTML (no rehype-raw plugin) — markdown becomes React elements, not
 * innerHTML — so this is sanitised by construction (Build Spec Section
 * 12's "sanitised on render" requirement).
 */
export function MarkdownPage({
  title,
  bodyMarkdown,
}: {
  title: string;
  bodyMarkdown: string;
}) {
  return (
    <article className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="mb-6 font-[family-name:var(--font-heading)] text-3xl font-semibold text-[var(--color-ink-text)]">
        {title}
      </h1>
      <div className="prose prose-sm max-w-none text-[var(--color-ink-text)]/85">
        <ReactMarkdown remarkPlugins={[remarkGfm]}>{bodyMarkdown}</ReactMarkdown>
      </div>
    </article>
  );
}
