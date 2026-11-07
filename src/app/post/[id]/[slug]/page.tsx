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
  getListingOwnerId,
  getListingOwnerContact,
} from "@/services/listing-queries";
import { getPublicListing } from "@/app/post/listing-data";
import { readSession } from "@/lib/auth";

type PageProps = {
  params: Promise<{ id: string; slug: string }>;
};

export const revalidate = 300;

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;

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

  const parsedId = listingIdSchema.safeParse(id);

  if (!parsedId.success) {
    notFound();
  }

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

  const [geometry, adjacent, ownerId, session] = await Promise.all([
    getListingGeometry(listing.id),
    runAdjacentListingQuery(listing),
    getListingOwnerId(listing.id),
    readSession(),
  ]);
  const resolved = listing.status === "RESOLVED";
  const isOwner = Boolean(session?.userId && ownerId && session.userId === ownerId);
  const ownerContact =
    isOwner && session?.userId
      ? await getListingOwnerContact(listing.id, session.userId)
      : null;

  return (
    <PostStory
      geometry={geometry}
      listing={listing}
      resolved={resolved}
      isOwner={isOwner}
      ownerContact={ownerContact}
      url={absoluteUrl(listingPath(listing.id, listing.title))}
      previous={adjacent.previous}
      next={adjacent.next}
    />
  );
}
