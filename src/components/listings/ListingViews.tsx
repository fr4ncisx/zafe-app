import Link from "next/link";

import { PinIcon } from "@/components/brand/icons";
import { SearchBox } from "@/components/listings/SearchBox";

import { InfiniteListingGrid } from "@/components/listings/InfiniteListingGrid";
import { CloverLogo } from "@/components/brand/CloverLogo";
import { buildPageHref } from "@/lib/link-query";
import type { ListingPage } from "@/services/listing-queries";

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
      href: "/?type=FOUND",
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
                scroll={false}
                aria-current={tab.current ? "page" : undefined}
                className={`flex items-baseline justify-center gap-2 rounded-full px-3 py-2 text-sm font-semibold transition-[background-color,color,box-shadow,transform] duration-300 active:scale-[0.98] ${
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
        className="group flex items-center justify-between gap-3 rounded-2xl border border-borde/80 bg-white p-3.5 shadow-card transition duration-150 hover:border-primary/40 hover:shadow-float active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-white">
            <PinIcon size={20} />
          </div>
          <div className="flex flex-col text-left">
            <span className="text-sm font-bold text-texto transition-colors group-hover:text-primary">
              Ver en el mapa
            </span>
            <span className="text-xs text-texto/65">
              Explorá publicaciones geolocalizadas en Santa Fe
            </span>
          </div>
        </div>
        <span
          aria-hidden="true"
          className="mr-1 text-texto/40 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-primary"
        >
          <svg
            className="h-5 w-5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
          </svg>
        </span>
      </Link>
  </div>
  );
}

/** How the chips look, whether they are on or off. One place, two chip bars. */
function chipClass(active: boolean) {
  return `rounded-full px-3 py-1.5 text-sm transition-[background-color,color,border-color,box-shadow,transform] duration-200 active:scale-[0.97] ${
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
  /** Changes the category filter copy to match the active listing type. */
  type?: "LOST" | "FOUND";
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
  type = "LOST",
}: FiltersProps) {
  const orders = [
    { value: "recent", label: "Más recientes" },
    { value: "oldest", label: "Más antiguos" },
  ] as const;

  const kinds = [
    { value: "POINT", label: "Punto exacto" },
    { value: "AREA", label: "Zona aproximada" },
    { value: "ROUTE", label: "Recorrido" },
  ] as const;

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const weekAgo = new Date(startOfToday);
  weekAgo.setDate(weekAgo.getDate() - 7);

  const monthAgo = new Date(startOfToday);
  monthAgo.setDate(monthAgo.getDate() - 30);

  const dates = [
    { from: startOfToday, to: undefined, label: "Hoy" },
    { from: weekAgo, to: undefined, label: "Últimos 7 días" },
    { from: monthAgo, to: undefined, label: "Últimos 30 días" },
    { from: undefined, to: monthAgo, label: "Más antiguos" },
  ] as const;

  const activeFrom = typeof query.from === "string" ? String(query.from) : "";
  const activeTo = typeof query.to === "string" ? String(query.to) : "";

  const dateIsActive = (from: Date | undefined, to: Date | undefined) =>
    (from ? activeFrom === from.toISOString() : !activeFrom) &&
    (to ? activeTo === to.toISOString() : !activeTo);

  const activeFilterCount =
    Number(order !== "recent") +
    Number(Boolean(activeFrom || activeTo)) +
    Number(Boolean(kind)) +
    Number(selectedTags.length > 0) +
    Number(Boolean(category));

  return (
    <div className="flex flex-col gap-3 text-sm">
      <SearchBox action={basePath} value={String(query.q ?? "")} query={query} />

      <details className="group rounded-card border border-borde bg-white/70 px-3">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-3 font-semibold text-texto marker:hidden">
          <span>Filtros</span>
          <span className="flex items-center gap-2 text-xs font-normal text-texto/60">
            {activeFilterCount > 0
              ? `${activeFilterCount} aplicados`
              : "Sin filtros"}
            <span
              aria-hidden="true"
              className="h-2 w-2 rotate-45 border-b border-r border-texto/60 transition-transform duration-200 group-open:-rotate-[135deg]"
            />
          </span>
        </summary>

        <div className="flex flex-col gap-3 border-t border-borde py-3">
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

          <nav aria-label="Fecha de publicación" className="flex flex-wrap items-center gap-2">
            <span aria-hidden="true" className="text-sm text-texto/60">
              Publicado
            </span>
            {dates.map(({ from, to, label }) => {
              const active = dateIsActive(from, to);

              return (
                <Link
                  key={label}
                  href={buildPageHref(basePath, query, {
                    from: active ? undefined : from?.toISOString(),
                    to: active ? undefined : to?.toISOString(),
                    page: 1,
                  })}
                  scroll={false}
                  aria-pressed={active}
                  className={chipClass(active)}
                >
                  {label}
                </Link>
              );
            })}
          </nav>

          <nav aria-label="Lugar del aviso" className="flex flex-wrap items-center gap-2">
            <span aria-hidden="true" className="text-sm text-texto/60">
              Lugar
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

          {tags.length > 0 ? (
            <nav aria-label="Etiquetas" className="flex flex-wrap items-center gap-2">
              <span aria-hidden="true" className="text-sm text-texto/60">
                Etiquetas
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

          {categories.length > 0 ? (
            <nav aria-label="Categoría" className="flex flex-wrap items-center gap-2">
              <span aria-hidden="true" className="text-sm text-texto/60">
                {type === "LOST" ? "Qué se perdió" : "Qué encontraron"}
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
        </div>
      </details>

      <p className="px-1 text-xs text-texto/60" aria-live="polite">
        {total === 1 ? "1 aviso" : `${total} avisos`}
      </p>
    </div>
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

export function ListingGrid({
  basePath = "/",
  page,
  query,
}: {
  basePath?: string;
  page: ListingPage;
  query: Record<string, string | number | undefined>;
}) {
  if (page.items.length === 0) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-card border border-dashed border-borde bg-white/60 px-6 py-14 text-center">
        <CloverLogo size={56} title="Sin resultados" />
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
    <>
      <InfiniteListingGrid
        key={`${query.type ?? "LOST"}-${JSON.stringify(query)}`}
        initialPage={page}
        query={query}
      />
      <Pagination basePath={basePath} query={query} page={page} />
    </>
  );
}
