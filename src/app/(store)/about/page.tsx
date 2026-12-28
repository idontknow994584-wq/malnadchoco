import type { Metadata } from "next";
import { MarkdownPage } from "@/components/content/markdown-page";
import { getContentPage, getPublicSettings } from "@/services/content.service";

export const metadata: Metadata = { title: "About Us" };

export default async function AboutPage() {
  const [page, settings] = await Promise.all([
    getContentPage("about"),
    getPublicSettings(),
  ]);

  return (
    <MarkdownPage
      title={page?.title ?? `About ${settings.brandName}`}
      bodyMarkdown={
        page?.bodyMarkdown ??
        `_The owner hasn't added an About page yet. Edit this in admin → Content pages._`
      }
    />
  );
}
