// Safe JSON-LD injection: escaping "<" prevents a value like "</script>"
// inside owner-edited settings data from breaking out of the script tag.
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
