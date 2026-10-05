import type { MetadataRoute } from "next";

import { absoluteUrl } from "@/lib/site";

/**
 * Everything is crawlable except the machine surface. The api returns private
 * data, and `/admin` is reserved for a future moderation area.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/admin/"],
      },
    ],
    sitemap: absoluteUrl("/sitemap.xml"),
    host: absoluteUrl("/"),
  };
}
