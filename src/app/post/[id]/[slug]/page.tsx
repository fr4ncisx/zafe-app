import type { Metadata } from "next";
import { NoPhotoIcon } from "@/components/brand/icons";
import Image from "next/image";
import { notFound, redirect } from "next/navigation";

import { LazyReadOnlyMap } from "@/components/map/LazyReadOnlyMap";
import { ContactReveal } from "@/components/post/ContactReveal";
import { ShareButton } from "@/components/post/ShareButton";
import { relativeTime } from "@/components/listings/ListingCard";
import { absoluteUrl, siteName } from "@/lib/site";
import { buildSlug, listingPath } from "@/lib/slug";
import { truncate } from "@/lib/text";
import { listingIdSchema } from "@/validations/listing";
import {
  getListingGeometry,
  getPublicListing,
  type PublicListing,
} from "@/services/listing-queries";

const LOCATION_LABEL: Record<PublicListing["locationKind"], string> = {
  POINT: "Punto exacto",
  AREA: "Zona aproximada",
  ROUTE: "Línea de colectivo",
};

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
      title: `${listing.title} | ${siteName}`,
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

  const geometry = await getListingGeometry(listing.id);
  const resolved = listing.status === "RESOLVED";

  return (
    <article className="flex flex-col gap-8">
      <header className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span
            className={`rounded-full px-3 py-1 font-medium ${
              listing.type === "LOST"
                ? "bg-primary/10 text-primary"
                : "bg-hoja-dark/10 text-hoja-dark"
            }`}
          >
            {listing.type === "LOST" ? "Perdido" : "Encontrado"}
          </span>
          <span className="rounded-full bg-borde/60 px-3 py-1 text-texto/70">
            {LOCATION_LABEL[listing.locationKind]}
          </span>
          {resolved ? (
            <span className="rounded-full bg-hoja-dark px-3 py-1 font-semibold text-white">
              Resuelto
            </span>
          ) : null}
          {/*
            What the tagger read out of the text, in its own group so it can be
            addressed by name. The category is optional and so are the tags: a
            notice whose text says nothing about what it is shows neither.
          */}
          <ul aria-label="Etiquetas del aviso" className="flex flex-wrap items-center gap-2">
            {listing.category ? (
              <li className="rounded-full bg-durazno/15 px-3 py-1 font-medium text-primary">
                {listing.category.label}
              </li>
            ) : null}
            {listing.tags.map((tag) => (
              <li key={tag} className="rounded-full bg-borde/60 px-3 py-1 text-texto/70">
                {tag}
              </li>
            ))}
          </ul>
        </div>

        <h1 className="text-2xl font-semibold tracking-tight text-texto">
          {listing.title}
        </h1>

        <p className="text-sm text-texto/60">
          Publicado {relativeTime(listing.createdAt)}
          {resolved && listing.resolvedAt
            ? ` · resuelto ${relativeTime(listing.resolvedAt)}`
            : ""}
        </p>
      </header>

      <div className="relative aspect-4/3 overflow-hidden rounded-card border border-borde bg-durazno/10">
        {listing.photoUrl ? (
          <Image
            src={listing.photoUrl}
            alt={listing.title}
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 960px"
            className="object-contain"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-texto/45">
            <NoPhotoIcon size={34} />
            <span className="text-sm font-medium tracking-wide uppercase">
              Esta persona no subió foto
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-8">
        <div className="flex flex-col gap-6">
          <p className="whitespace-pre-line text-lg leading-relaxed text-texto/90">
            {listing.description}
          </p>

          <section aria-labelledby="location-heading" className="flex flex-col gap-3">
            <h2 id="location-heading" className="text-lg font-semibold text-texto">
              Dónde buscarlo
            </h2>
            <p className="text-texto/80">{listing.locationLabel}</p>
            {geometry ? <LazyReadOnlyMap geometry={geometry} /> : null}
            <p className="text-sm text-texto/60">
              {listing.locationKind === "AREA" && listing.radiusM
                ? `Zona de unos ${listing.radiusM} metros alrededor del punto.`
                : listing.locationKind === "ROUTE"
                  ? "Recorrido dibujado de la línea donde se perdió o apareció."
                  : "Ubicación aproximada, no exacta."}
            </p>
          </section>
        </div>

        <aside className="flex flex-col gap-6">
          {resolved ? (
            <div className="rounded-card border border-hoja-dark/40 bg-hoja-dark/5 p-4">
              <p className="font-semibold text-texto">
                Este aviso ya fue resuelto
              </p>
              <p className="mt-1 text-sm text-texto/80">
                Quien lo publicó marcó que apareció. Si creés que se trata de otro
                caso, buscá avisos similares.
              </p>
            </div>
          ) : (
            <ContactReveal listingId={listing.id} />
          )}

          <ShareButton
            title={listing.title}
            url={absoluteUrl(listingPath(listing.id, listing.title))}
          />
        </aside>
      </div>
    </article>
  );
}
