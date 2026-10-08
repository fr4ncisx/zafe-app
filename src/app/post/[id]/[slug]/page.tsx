import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { PostStory } from "@/components/post/PostStory";
import { absoluteUrl, siteName } from "@/lib/site";
import { buildSlug, listingPath } from "@/lib/slug";
import { truncate } from "@/lib/text";
import { listingIdSchema } from "@/validations/listing";
import {
  runAdjacentListingQuery,
  getListingGeometry,
  getPublicListing,
} from "@/services/listing-queries";

type PageProps = {
  params: Promise<{ id: string; slug: string }>;
};

/**
 * The page reads `params` before it can decide between 404 and a redirect to
 * the canonical slug, so it renders per request. Data reads are cached, which
 * keeps the query cost flat.
 */
export const revalidate = 300;

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;

  // Postgres rejects a malformed uuid, so it is checked before any query.
  const parsedId = listingIdSchema.safeParse(id);

  if (!parsedId.success) {
    return { title: "Aviso no encontrado", robots: { index: false } };
  }

  const listing = await getPublicListing(parsedId.data, {
    includeResolved: true,
  });

  if (!listing) {
    return { title: "Aviso no encontrado", robots: { index: false } };
  }

  const description = truncate(listing.description, 155);
  const url = absoluteUrl(listingPath(listing.id, listing.title));

  return {
    title: listing.title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "article",
      title: `${siteName} | ${listing.title}`,
      description,
      url,
      // The image comes from the opengraph-image file convention in this
      // segment, so Next injects it and caches it with the listing.
    },
    twitter: {
      card: "summary_large_image",
      title: listing.title,
      description,
    },
  };
}

export default async function PostPage({ params }: PageProps) {
  const { id, slug } = await params;

  // A malformed uuid would make Postgres throw, and a 500 is the wrong answer.
  const parsedId = listingIdSchema.safeParse(id);

  if (!parsedId.success) {
    notFound();
  }

  // Resolved listings stay reachable by direct link, so a shared url keeps
  // working and shows that the search is over.
  const listing = await getPublicListing(parsedId.data, {
    includeResolved: true,
  });

  if (!listing) {
    notFound();
  }

  const canonicalSlug = buildSlug(listing.title);

  if (slug !== canonicalSlug) {
    redirect(listingPath(listing.id, listing.title));
  }

  const [geometry, adjacent] = await Promise.all([
    getListingGeometry(listing.id),
    runAdjacentListingQuery(listing),
  ]);
  const resolved = listing.status === "RESOLVED";

  return (
    <PostStory
      geometry={geometry}
      listing={listing}
      resolved={resolved}
      url={absoluteUrl(listingPath(listing.id, listing.title))}
      previous={adjacent.previous}
      next={adjacent.next}
    />
  );
}
