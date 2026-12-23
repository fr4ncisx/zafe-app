import type { Metadata } from "next";
import Link from "next/link";
import { AccountRecovery } from "@/components/account/AccountRecovery";
import { Suspense } from "react";

import {
  ListingGrid,
  SearchFilters,
  TypeTabs,
} from "@/components/listings/ListingViews";
import { RevealCarousel } from "@/components/listings/RevealCarousel";
import { ListingChangeListener } from "@/components/listings/ListingChangeListener";
import { AnimatedCounter } from "@/components/listings/AnimatedCounter";
import { ListingSkeleton } from "@/components/listings/ListingSkeleton";
import { fetchHomePayload } from "@/lib/api-client";
import { pageOpenGraph, siteName } from "@/lib/site";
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

  const apiParams = new URLSearchParams();
  apiParams.set("type", type);
  if (query.q) apiParams.set("q", query.q);
  for (const tag of query.tags) apiParams.append("tag", tag);
  if (query.category) apiParams.set("category", query.category);
  if (query.kind) apiParams.set("kind", query.kind);
  if (query.from) apiParams.set("from", query.from.toISOString());
  if (query.to) apiParams.set("to", query.to.toISOString());
  apiParams.set("order", query.order);
  apiParams.set("page", String(query.page));
  apiParams.set("limit", String(query.limit));

  const { page, counts, tags, categories, recovered, featured } = await fetchHomePayload(apiParams);

  const linkQuery = toLinkQuery({ ...query, type: undefined });

  const isFiltered = Boolean(
    query.q || query.tags.length > 0 || query.category || query.kind || query.from || query.to || query.order !== "recent",
  );

  return (
    <section className="flex flex-col gap-6">
      {typeof params.error === "string" && params.error && <AccountRecovery error={params.error} />}
      <div className="flex flex-col gap-3">
        <div className="flex flex-col items-center gap-1 text-center">
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {TITLES[type]}
          </h1>
          {recovered > 0 ? (
            <p className="flex items-center justify-center gap-1.5 text-sm font-medium text-foreground/80">
              <AnimatedCounter value={recovered} className="font-semibold text-foreground" />
              <span>{recovered === 1 ? "aviso recuperado" : "avisos recuperados"}</span>
            </p>
          ) : null}
        </div>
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

      <RevealCarousel listings={featured} />

      <ListingGrid
        page={page}
        query={{ ...linkQuery, type }}
        emptyAction={isFiltered
          ? { href: type === "FOUND" ? "/?type=FOUND" : "/", label: "Limpiar búsqueda y filtros" }
          : type === "LOST" && counts.found > 0
            ? { href: "/?type=FOUND", label: "Ver encontrados" }
            : type === "FOUND" && counts.lost > 0
              ? { href: "/", label: "Ver perdidos" }
              : { href: "/publish", label: "Publicar un aviso" }}
        filtered={isFiltered}
      />

      {isFiltered && page.items.length > 0 ? (
        <p className="text-sm text-foreground/80">
          <Link href={type === "FOUND" ? "/?type=FOUND" : "/"} className="hover:underline">
            Volver a ver todos los avisos
          </Link>
        </p>
      ) : null}
    </section>
  );
}
