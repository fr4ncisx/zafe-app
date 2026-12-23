import type { MetadataRoute } from "next";

import { fetchSitemapListings } from "@/lib/api-client";
import { absoluteUrl } from "@/lib/site";
import { listingPath } from "@/lib/slug";

export const dynamic = "force-dynamic";

type StaticRoute = {
  path: string;
  priority: number;
  changeFrequency: "daily" | "weekly" | "monthly";
};

const STATIC_ROUTES: StaticRoute[] = [
  // The lost tab is the landing route. `/posts/lost` redirects here permanently
  // and is not in the sitemap, because listing a url that answers 308 is asking a
  // crawler to spend a request on finding out what the redirect already says.
  { path: "/", priority: 1, changeFrequency: "daily" },
  { path: "/?type=FOUND", priority: 0.9, changeFrequency: "daily" },
  { path: "/publish", priority: 0.6, changeFrequency: "monthly" },
  { path: "/privacy", priority: 0.3, changeFrequency: "monthly" },
  { path: "/terms", priority: 0.3, changeFrequency: "monthly" },
];

/**
 * Dynamic sitemap: the static routes plus every active listing. Listing urls
 * come from the same slug builder the detail page uses, so the url in the
 * sitemap is exactly the canonical url a visitor gets, with no redirect needed.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  let listings: { id: string; title: string; updatedAt: string }[] = [];
  try {
    listings = await fetchSitemapListings();
  } catch {
    listings = [];
  }
  const now = new Date();

  const staticEntries: MetadataRoute.Sitemap = STATIC_ROUTES.map((route) => ({
    url: absoluteUrl(route.path),
    lastModified: now,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));

  const listingEntries: MetadataRoute.Sitemap = listings.map((listing) => ({
    url: absoluteUrl(listingPath(listing.id, listing.title)),
    lastModified: new Date(listing.updatedAt),
    changeFrequency: "weekly",
    priority: 0.7,
  }));

  return [...staticEntries, ...listingEntries];
}
