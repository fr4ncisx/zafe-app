import Link from "next/link";

import { PinIcon } from "@/components/brand/icons";

import { ListingCard } from "@/components/listings/ListingCard";
import { PeachLogo } from "@/components/brand/PeachLogo";
import { SearchBox } from "@/components/listings/SearchBox";
import { buildPageHref } from "@/lib/link-query";
import type { ListingPage } from "@/services/listing-queries";
import { DEFAULT_PAGE_SIZE } from "@/validations/listing-query";

/** A tag the tagger produced, with how many notices carry it. */
export type TagChip = {
  tag: string;
  count: number;
};

/** A category the site learned, with how many active notices carry it. */
export type CategoryChip = {
  slug: string;
  label: string;
  count: number;
};

/** What each type tab is worth, so the visitor knows before tapping. */
export type TypeCounts = {
  lost: number;
  found: number;
};

/**
 * The two tabs, and the whole navigation of the site.
 *
 * They are links, not `role="tab"`. A tab pattern promises panels that follow the
 * selection in place, and here each one is a different url that survives being
 * shared, bookmarked and opened without javascript. `aria-current="page"` is the
 * honest marker for that.
 *
 * Switching tab drops the filters. Carrying a search for "llave" over to
 * Encontrados finds nothing and reads as a broken site; a fresh start on the
 * other tab is what the tap meant.
 */
export function TypeTabs({
  current,
  counts,
}: {
  current: "LOST" | "FOUND";
  counts: TypeCounts;
}) {
  const tabs = [
    { href: "/", label: "Perdidos", count: counts.lost, current: current === "LOST" },
    {
      href: "/posts/found",
      label: "Encontrados",
      count: counts.found,
      current: current === "FOUND",
    },
  ] as const;

  return (
    <div className="flex flex-col gap-3">
      <nav aria-label="Tipo de aviso">
        <ul className="grid grid-cols-2 gap-1 rounded-full bg-borde/50 p-1">
          {tabs.map((tab) => (
            <li key={tab.href}>
              <Link
                href={tab.href}
                aria-current={tab.current ? "page" : undefined}
                className={`flex items-baseline justify-center gap-2 rounded-full px-3 py-2 text-sm font-semibold transition-colors ${
                  tab.current
                    ? "bg-white text-primary shadow-sm"
                    : "text-texto/70 hover:text-texto"
                }`}
              >
                {tab.label}
                <span className="text-xs font-normal opacity-70">{tab.count}</span>
              </Link>
            </li>
          ))}
        </ul>
    </nav>

      {/*
        The map is a link and not a third tab.

        Perdidos and Encontrados are two views of one list, which is what a tab
        pair means. The map is a different kind of page, a full screen surface, so
        calling it a tab would claim it filters this list when it does not. It
        lives beside the tabs and stays out of the nav, which carries `aria-current`
        for the page you are on.
      */}
      <Link
        href="/map"
        className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-texto/70 transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <PinIcon size={16} />
        Ver en el mapa
      </Link>
  </div>
  );
}

/** How the chips look, whether they are on or off. One place, two chip bars. */
function chipClass(active: boolean) {
  return `rounded-full px-3 py-1.5 text-sm transition-colors ${
    active
      ? "bg-primary font-semibold text-white"
      : "border border-borde bg-white text-texto hover:bg-durazno/10"
  }`;
}

type FiltersProps = {
  /** Where the form posts without javascript, and what the links build on. */
  basePath: string;
  /** The validated query, as it travels in an href. */
  query: Record<string, string | number | undefined>;
  /** Tags currently applied, from the url. */
  selectedTags: string[];
  /** Chips to offer. Only tags two or more notices carry. */
  tags: TagChip[];
  /** The ordering applied, from the url. */
  order: string;
  /** The one category applied, from the url, or nothing. */
  category?: string;
  /** The location kind applied, from the url, or nothing. */
  kind?: string;
  total: number;
  /** What the site has learned to call things, with counts. */
  categories?: CategoryChip[];
};

/** Adds or removes a tag from the applied list, keeping it free of duplicates. */
export function toggleTag(current: string[], tag: string): string[] {
  return current.includes(tag)
    ? current.filter((value) => value !== tag)
    : [...current, tag];
}

export function SearchFilters({
  basePath,
  query,
  selectedTags,
  tags,
  order,
  category,
  kind,
  total,
  categories = [],
}: FiltersProps) {
  const orders = [
    { value: "recent", label: "Más recientes" },
    { value: "oldest", label: "Más antiguos" },
  ] as const;

  /*
    The three ways a notice can be pinned, in the words of the publish form rather
    than the words of the database. `kind` was validated, wired into the query and
    tested from the first day and had no control at all, which is the worst kind of
    missing: the capability was there and nobody could reach it.
  */
  const kinds = [
    { value: "POINT", label: "Un punto" },
    { value: "AREA", label: "Una zona" },
    { value: "ROUTE", label: "Una línea" },
  ] as const;

  /*
    Windows rather than a date picker. A phone date input is a small target that
    opens a calendar nobody thinks of as a filter, and the answer to "show me what
    is new today" is a tap, not a date. The values are computed once per render
    from the current time rather than hardcoded, so the window does not drift.
  */
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const weekAgo = new Date(startOfToday);
  weekAgo.setDate(weekAgo.getDate() - 7);

  const dates = [
    { value: startOfToday.toISOString(), label: "Hoy" },
    { value: weekAgo.toISOString(), label: "Esta semana" },
  ] as const;

  const activeFrom = typeof query.from === "string" ? String(query.from) : "";

  return (
    <section
      aria-label="Buscar y filtrar avisos"
      className="flex flex-col gap-4 rounded-card border border-borde bg-white p-4"
    >
      <SearchBox action={basePath} value={String(query.q ?? "")} query={query} />

      <div className="flex flex-col gap-3 text-sm">
        <nav aria-label="Orden" className="flex flex-wrap items-center gap-2">
          <span aria-hidden="true" className="text-sm text-texto/60">
            Orden
          </span>
          {orders.map(({ value, label }) => (
            <Link
              key={value}
              href={buildPageHref(basePath, query, { order: value, page: 1 })}
              scroll={false}
              aria-pressed={order === value}
              className={chipClass(order === value)}
            >
              {label}
            </Link>
          ))}
        </nav>

        {/* Cuando está activo, el chip es el que lo saca. Un filtro sin salida es un callejón. */}
        {/*
          Always drawn. The first version only drew this row when a date was
          already applied, which made it impossible to ever apply one: the control
          that sets the filter was hidden behind the filter. A filter with no way
          in is worse than no filter, because the page still claims to be
          filterable.
        */}
        <nav aria-label="Fecha" className="flex flex-wrap items-center gap-2">
          <span aria-hidden="true" className="text-sm text-texto/60">
            Fecha
          </span>
          {dates.map(({ value, label }) => (
            <Link
              key={value}
              href={buildPageHref(basePath, query, {
                from: activeFrom === value ? undefined : value,
                page: 1,
              })}
              scroll={false}
              aria-pressed={activeFrom === value}
              className={chipClass(activeFrom === value)}
            >
              {label}
            </Link>
          ))}
        </nav>

        <nav aria-label="Tipo de lugar" className="flex flex-wrap items-center gap-2">
          <span aria-hidden="true" className="text-sm text-texto/60">
            Dónde
          </span>
          {kinds.map(({ value, label }) => (
            <Link
              key={value}
              href={buildPageHref(basePath, query, {
                kind: kind === value ? undefined : value,
                page: 1,
              })}
              scroll={false}
              aria-pressed={kind === value}
              className={chipClass(kind === value)}
            >
              {label}
            </Link>
          ))}
        </nav>

        {/*
          Chips built out of what people actually wrote, rather than a fixed
          vocabulary. A chip is a link: it survives a reload, it can be shared,
          and it works without javascript, which a styled radio group does not.
        */}
        {tags.length > 0 ? (
          <nav aria-label="Tags" className="flex flex-wrap items-center gap-2">
            <span aria-hidden="true" className="text-sm text-texto/60">
              Tags
            </span>
            {tags.map(({ tag, count }) => {
              const active = selectedTags.includes(tag);

              return (
                <Link
                  key={tag}
                  href={buildPageHref(basePath, query, {
                    tags: toggleTag(selectedTags, tag).join(","),
                    page: 1,
                  })}
                  scroll={false}
                  aria-pressed={active}
                  className={chipClass(active)}
                >
                  {tag}
                  <span className="ml-1.5 text-xs opacity-70">{count}</span>
                </Link>
              );
            })}
          </nav>
        ) : null}

        {/*
          The category is one at a time, not a set. Tags stack because a lost key
          is also a lost thing that is also metal, and narrowing helps. The category
          is the site's own guess at what the notice is, so two of them together is
          a contradiction rather than a narrowing.
        */}
        {categories.length > 0 ? (
          <nav aria-label="Categoría" className="flex flex-wrap items-center gap-2">
            <span aria-hidden="true" className="text-sm text-texto/60">
              Qué es
            </span>
            {categories.map((entry) => (
              <Link
                key={entry.slug}
                href={buildPageHref(basePath, query, {
                  category: category === entry.slug ? undefined : entry.slug,
                  page: 1,
                })}
                scroll={false}
                aria-pressed={category === entry.slug}
                className={chipClass(category === entry.slug)}
              >
                {entry.label}
                <span className="ml-1.5 text-xs opacity-70">{entry.count}</span>
              </Link>
            ))}
          </nav>
        ) : null}

        <p className="text-texto/60" aria-live="polite">
          {total === 1 ? "1 aviso" : `${total} avisos`}
        </p>
      </div>
    </section>
  );
}

type PaginationProps = {
  basePath: string;
  query: Record<string, string | number | undefined>;
  page: ListingPage;
};

export function Pagination({ basePath, query, page }: PaginationProps) {
  if (page.totalPages <= 1) {
    return null;
  }

  const previous = page.page - 1;
  const next = page.page + 1;

  return (
    <nav
      aria-label="Paginación de avisos"
      className="flex items-center justify-between gap-4"
    >
      {previous >= 1 ? (
        <Link
          href={buildPageHref(basePath, query, { page: previous })}
          className="rounded-full border border-borde bg-white px-5 py-2 text-sm font-medium text-texto hover:bg-durazno/10"
          rel="prev"
        >
          Anteriores
        </Link>
      ) : (
        <span className="px-5 py-2 text-sm text-texto/40">Anteriores</span>
      )}

      <p className="text-sm text-texto/70">
        Página {page.page} de {page.totalPages}
      </p>

      {next <= page.totalPages ? (
        <Link
          href={buildPageHref(basePath, query, { page: next })}
          className="rounded-full border border-borde bg-white px-5 py-2 text-sm font-medium text-texto hover:bg-durazno/10"
          rel="next"
        >
          Siguientes
        </Link>
      ) : (
        <span className="px-5 py-2 text-sm text-texto/40">Siguientes</span>
      )}
    </nav>
  );
}

export function ListingGrid({ page }: { page: ListingPage }) {
  if (page.items.length === 0) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-card border border-dashed border-borde bg-white/60 px-6 py-14 text-center">
        <PeachLogo size={56} title="Sin resultados" />
        <div>
          <p className="font-semibold text-texto">
            Todavía no hay avisos que coincidan
          </p>
          <p className="mt-1 text-texto/70">
            Probá con otra búsqueda, o publicá el primero con el botón de abajo.
          </p>
        </div>
      </div>
    );
  }

  return (
    <ul aria-label="Avisos publicados" className="grid grid-cols-1 gap-4">
      {page.items.map((listing) => (
        <li key={listing.id} className="flex">
          <div className="flex w-full">
            <ListingCard listing={listing} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export const listingPageSize = DEFAULT_PAGE_SIZE;
