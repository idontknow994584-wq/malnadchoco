import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MarkdownPage } from "@/components/content/markdown-page";
import { getContentPage } from "@/services/content.service";

export const metadata: Metadata = { title: "Privacy Policy" };

export default async function PrivacyPolicyPage() {
  const page = await getContentPage("privacy-policy");
  if (!page) notFound();
  return <MarkdownPage title={page.title} bodyMarkdown={page.bodyMarkdown} />;
}
