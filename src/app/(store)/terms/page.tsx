import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MarkdownPage } from "@/components/content/markdown-page";
import { getContentPage } from "@/services/content.service";

export const metadata: Metadata = { title: "Terms and Conditions" };

export default async function TermsPage() {
  const page = await getContentPage("terms");
  if (!page) notFound();
  return <MarkdownPage title={page.title} bodyMarkdown={page.bodyMarkdown} />;
}
