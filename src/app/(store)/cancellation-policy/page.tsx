import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MarkdownPage } from "@/components/content/markdown-page";
import { getContentPage } from "@/services/content.service";

export const metadata: Metadata = { title: "Cancellation Policy" };

export default async function CancellationPolicyPage() {
  const page = await getContentPage("cancellation-policy");
  if (!page) notFound();
  return <MarkdownPage title={page.title} bodyMarkdown={page.bodyMarkdown} />;
}
