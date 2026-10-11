import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import {
  ListingGrid,
  SearchFilters,
  TypeTabs,
} from "@/components/listings/ListingViews";
import { RevealCarousel } from "@/components/listings/RevealCarousel";
import { ListingChangeListener } from "@/components/listings/ListingChangeListener";
import { Sparkle } from "@/components/brand/Sparkle";
import { AnimatedCounter } from "@/components/listings/AnimatedCounter";
import { ListingSkeleton } from "@/components/listings/ListingSkeleton";
import { pageOpenGraph, siteName } from "@/lib/site";
import {
  countActiveListings,
  countRecovered,
  getFeaturedListings,
  listListings,
  listCategoryCloud,
  listTagCloud,
} from "@/services/listing-queries";
import { parseListingQuery, toLinkQuery } from "@/validations/listing-query";

/**
 * The landing route, and the only listing view.
 *
 * Someone who opens the site wants to see what was lost, so that is the default.
 * The found tab is the same view with `?type=FOUND`, not a separate route: a tab
 * that loads a new page is a link, and the two types are one list with a filter.
 */
const TITLES = {
  LOST: "Cosas perdidas en Santa Fe",
  FOUND: "Cosas encontradas en Santa Fe",
} as const;

const DESCRIPTIONS = {
  LOST: "Avisos de objetos y mascotas perdidas en Santa Fe, Argentina. Buscá por texto, etiqueta o zona.",
  FOUND: "Avisos de objetos y mascotas encontrados en Santa Fe, Argentina. Puede ser el tuyo.",
} as const;

export const metadata: Metadata = {
  title: `${siteName} | ${TITLES.LOST}`,
  description: DESCRIPTIONS.LOST,
  alternates: { canonical: "/" },
  openGraph: pageOpenGraph({
    title: `${siteName} | ${TITLES.LOST}`,
    description: DESCRIPTIONS.LOST,
    url: "/",
  }),
};

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function Home({ searchParams }: PageProps) {
  // Reading searchParams is runtime data, so it lives behind a Suspense
  // boundary. The static shell still prerenders.
  return (
    <Suspense fallback={<ListingSkeleton />}>
      <HomeContent searchParams={searchParams} />
    </Suspense>
  );
}

async function HomeContent({ searchParams }: PageProps) {
  const params = await searchParams;

  // The type comes from the query string, so the two tabs are one view. A hand
  // edited `?type=LOST` on the found tab is ignored rather than obeyed.
  const type = params.type === "FOUND" ? "FOUND" : "LOST";
  const query = { ...parseListingQuery(params), type } as const;

  const [page, counts, tags, categories, recovered, featured] = await Promise.all([
    listListings(query),
    countActiveListings(),
    listTagCloud(type),
    listCategoryCloud(type),
    countRecovered(),
    getFeaturedListings(6),
  ]);

  const linkQuery = toLinkQuery({ ...query, type: undefined });

  const isFiltered = Boolean(
    query.q || query.tags.length > 0 || query.category || query.kind || query.from,
  );

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col items-center gap-1.5 text-center">
          <h1 className="text-[1.75rem] font-bold tracking-tight text-texto sm:text-3xl">
            {TITLES[type]}
          </h1>
          <p className="flex items-center justify-center gap-1.5 text-base text-texto/90">
            <Sparkle size={16} variant="on-light" />
            <AnimatedCounter value={recovered} className="font-semibold text-texto" />
            <span>santafesinos ya zafaron</span>
            <Sparkle size={16} variant="on-light" />
          </p>
        </div>
        <RevealCarousel listings={featured} />
      </div>

      <TypeTabs current={type} counts={counts} />
      <ListingChangeListener type={type} />

      <SearchFilters
        basePath="/"
        query={{
          ...linkQuery,
          type: type === "FOUND" ? "FOUND" : undefined,
          q: query.q,
        }}
        selectedTags={query.tags}
        tags={tags}
        categories={categories}
        order={query.order}
        category={query.category}
        kind={query.kind}
        total={page.total}
        type={type}
      />

      <ListingGrid page={page} query={{ ...linkQuery, type }} />

      {isFiltered ? (
        <p className="text-sm text-texto/60">
          <Link href={type === "FOUND" ? "/?type=FOUND" : "/"} className="hover:underline">
            Volver a ver todos los avisos
          </Link>
        </p>
      ) : null}
    </section>
  );
}
