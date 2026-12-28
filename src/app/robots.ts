import type { MetadataRoute } from "next";
import { env } from "@/lib/env";

// Build Spec Section 12: disallow /admin, /api, /orders.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/api", "/orders"],
    },
    sitemap: `${env.NEXT_PUBLIC_APP_URL}/sitemap.xml`,
  };
}
