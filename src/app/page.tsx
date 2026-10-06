import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";


import {
  ListingGrid,
  Pagination,
  SearchFilters,
  TypeTabs,
} from "@/components/listings/ListingViews";
import { Sparkle } from "@/components/brand/Sparkle";
import { ListingSkeleton } from "@/components/listings/ListingSkeleton";
import { NewNotices } from "@/components/listings/NewNotices";
import { pageOpenGraph } from "@/lib/site";
import {
  countActiveListings,
  countRecovered,
  listListings,
  listCategoryCloud,
  listTagCloud,
} from "@/services/listing-queries";
import { parseListingQuery, toLinkQuery } from "@/validations/listing-query";

/**
 * The landing route, and the lost tab.
 *
 * Someone who opens the site wants to see what was lost, so that is what is here,
 * and `/posts/lost` redirects to this url. There is no third "everything" view: a
 * lost and found is two lists, and a tab that shows both is a tab that hides half
 * of what you came for.
 */
const TITLE = "Cosas perdidas en Santa Fe";
const DESCRIPTION =
  "Avisos de objetos y mascotas perdidas en Santa Fe, Argentina. Buscá por texto, etiqueta o zona.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: pageOpenGraph({ title: TITLE, description: DESCRIPTION, url: "/" }),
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

  // The type is fixed here rather than read from the url, so a shared link to `/`
  // cannot smuggle in the other tab.
  const query = { ...parseListingQuery(params), type: "LOST" } as const;

  const [page, counts, tags, categories, recovered] = await Promise.all([
    listListings(query),
    countActiveListings(),
    listTagCloud("LOST"),
    listCategoryCloud("LOST"),
    countRecovered(),
  ]);

  const linkQuery = toLinkQuery({ ...query, type: undefined });

  const isFiltered = Boolean(
    query.q || query.tags.length > 0 || query.category || query.kind || query.from,
  );

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        {/*
          No wordmark here, on purpose.

          The header is the brand and it is on every page, so a second mark a few
          centimetres below it repeated the name twice on the first screen anybody
          sees. It was written before the header existed. What is left is the line
          that says what the site is, which the mark was not saying anyway.
        */}
        <h1 className="text-2xl font-semibold tracking-tight text-texto">
          Cosas perdidas en Santa Fe
        </h1>
        <p className="text-lg text-texto/80">
          {counts.lost === 0
            ? "Todavía no hay avisos perdidos. Sé la primera persona en publicar uno."
            : `${counts.lost} ${
                counts.lost === 1 ? "aviso perdido" : "avisos perdidos"
              }. Publicá el tuyo en menos de 30 segundos, sin registrarte.`}
        </p>

        {/*
          The counter, in the full lockup with a sparkle at each end.

          It counts lost notices whose owner said they recovered the thing, and
          nothing else. A notice closed because somebody gave up is not a
          recovery, and a number that counted it would be congratulating people
          who never got anything back. It stays off the page entirely until there
          is at least one, because a zero reads as a failure rather than as a
          young site.
        */}
        {recovered > 0 ? (
          <p className="flex items-center justify-center gap-1 pt-2 font-marca text-xl text-primary">
            <Sparkle size={14} className="opacity-90" />
            {recovered} santafesinos tuvieron Ojete
            <Sparkle size={14} className="opacity-90" />
          </p>
        ) : null}
      </div>

      <TypeTabs current="LOST" counts={counts} />

      <NewNotices type="LOST" tabLabel="Perdidos" />

      <SearchFilters
        basePath="/"
        query={linkQuery}
        selectedTags={query.tags}
        tags={tags}
        categories={categories}
        order={query.order}
        category={query.category}
        kind={query.kind}
        total={page.total}
      />

      <ListingGrid page={page} />

      <Pagination basePath="/" query={linkQuery} page={page} />

      {isFiltered ? (
        <p className="text-sm text-texto/60">
          <Link href="/" className="hover:underline">
            Volver a ver todos los avisos
          </Link>
        </p>
      ) : null}
    </section>
  );
}