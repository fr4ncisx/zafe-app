import type { Metadata } from "next";
import { Suspense } from "react";

import {
  ListingGrid,
  Pagination,
  SearchFilters,
  TypeTabs,
} from "@/components/listings/ListingViews";
import { ListingSkeleton } from "@/components/listings/ListingSkeleton";
import { NewNotices } from "@/components/listings/NewNotices";
import { pageOpenGraph } from "@/lib/site";
import {
  countActiveListings,
  listListings,
  listCategoryCloud,
  listTagCloud,
} from "@/services/listing-queries";
import { parseListingQuery, toLinkQuery } from "@/validations/listing-query";

/**
 * The found tab, and the only listing route besides the landing one.
 *
 * `/posts/lost` redirects permanently to `/`, which is where lost avisos live.
 * Keeping a route that answers the same thing as the landing route would mean two
 * urls for the same list, and the search engines would have to guess which one to
 * keep.
 */
const TITLE = "Cosas encontradas en Santa Fe";
const DESCRIPTION =
  "Avisos de objetos y mascotas encontrados en Santa Fe, Argentina. Puede ser el tuyo.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/posts/found" },
  openGraph: pageOpenGraph({
    title: TITLE,
    description: DESCRIPTION,
    url: "/posts/found",
  }),
};

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function FoundPage({ searchParams }: PageProps) {
  // searchParams is runtime data, so it lives behind a Suspense boundary and the
  // shell still prerenders.
  return (
    <Suspense fallback={<ListingSkeleton />}>
      <FoundContent searchParams={searchParams} />
    </Suspense>
  );
}

async function FoundContent({ searchParams }: PageProps) {
  const params = await searchParams;

  // The type comes from the route, so it always wins over a hand edited query
  // string.
  const query = { ...parseListingQuery(params), type: "FOUND" } as const;

  const [page, counts, tags, categories] = await Promise.all([
    listListings(query),
    countActiveListings(),
    listTagCloud("FOUND"),
    listCategoryCloud("FOUND"),
  ]);

  const linkQuery = toLinkQuery({ ...query, type: undefined });

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight text-texto">
          Cosas encontradas
        </h1>
        <p className="text-lg text-texto/80">
          Alguien encontró algo y lo publicó. Si es tuyo, revelá el contacto.
        </p>
      </div>

      <TypeTabs current="FOUND" counts={counts} />

      <NewNotices type="FOUND" tabLabel="Encontrados" />

      <SearchFilters
        basePath="/posts/found"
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

      <Pagination basePath="/posts/found" query={linkQuery} page={page} />
    </section>
  );
}