import { notFound, redirect } from "next/navigation";

import { listingPath } from "@/lib/slug";
import { listingIdSchema } from "@/validations/listing";
import { getPublicListing } from "@/services/listing-queries";

type PageProps = {
  params: Promise<{ id: string }>;
};

/**
 * A notice without its slug, for example the link the success screen offers or
 * an old message someone kept. The slug is derived from the title, so the only
 * honest answer is to redirect to the canonical url.
 *
 * This route renders per request on purpose: it must not be cached under a url
 * that is never linked from anywhere.
 */
export const revalidate = 0;

export async function generateMetadata({ params }: PageProps) {
  const { id } = await params;
  const parsedId = listingIdSchema.safeParse(id);

  if (!parsedId.success) {
    return { title: "Aviso no encontrado", robots: { index: false } };
  }

  const listing = await getPublicListing(parsedId.data, { includeResolved: true });

  if (!listing) {
    return { title: "Aviso no encontrado", robots: { index: false } };
  }

  return {
    title: listing.title,
    description: listing.description.slice(0, 155),
    alternates: { canonical: listingPath(listing.id, listing.title) },
  };
}

export default async function PostWithoutSlugPage({ params }: PageProps) {
  const { id } = await params;
  const parsedId = listingIdSchema.safeParse(id);

  if (!parsedId.success) {
    notFound();
  }

  const listing = await getPublicListing(parsedId.data, { includeResolved: true });

  if (!listing) {
    notFound();
  }

  redirect(listingPath(listing.id, listing.title));
}
