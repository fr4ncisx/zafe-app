import Link from "next/link";

import { PinIcon } from "@/components/brand/icons";
import { SearchBox } from "@/components/listings/SearchBox";

import { InfiniteListingGrid } from "@/components/listings/InfiniteListingGrid";
import { CloverLogo } from "@/components/brand/CloverLogo";
import { buildPageHref } from "@/lib/link-query";
import type { ListingPage } from "@/types/listing";
import { LOCATION_KIND_OPTIONS } from "@/types/listing-location";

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
        <ul className="grid grid-cols-2 gap-1 rounded-full bg-border/50 p-1">
          {tabs.map((tab) => (
            <li key={tab.href}>
              <Link
                href={tab.href}
                scroll={false}
                aria-current={tab.current ? "page" : undefined}
                className={`flex min-h-11 items-center justify-center gap-2 rounded-full px-3 py-2 text-sm font-semibold transition-colors duration-200 ${
                  tab.current
                    ? "bg-white text-primary-dark shadow-card"
                    : "text-foreground/80 hover:text-foreground"
                }`}
              >
                {tab.label}
                <span className="text-xs font-normal">{tab.count}</span>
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
        className="group flex min-h-11 items-center justify-between gap-3 rounded-xl border border-border-control bg-white px-3.5 py-2 transition-colors duration-150 hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <div className="flex items-center gap-2.5">
          <PinIcon size={18} className="shrink-0 text-primary" />
          <span className="text-sm font-semibold text-foreground transition-colors group-hover:text-primary">
            Ver en el mapa
          </span>
        </div>
        <span
          aria-hidden="true"
          className="text-foreground/70 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-primary"
        >
          <svg
            className="h-4 w-4"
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
  return `inline-flex min-h-11 items-center gap-1 rounded-full px-3 py-1.5 text-sm transition-colors duration-150 ${
    active
      ? "bg-primary-dark font-semibold text-white"
      : "border border-border-control bg-white text-foreground hover:bg-clover-accent/10"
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
    { from: undefined, to: monthAgo, label: "Hace más de 30 días" },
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

      <details className="group rounded-card border border-border bg-white/70 px-3">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-3 font-semibold text-foreground marker:hidden">
          <span>Filtros</span>
          <span className="flex items-center gap-2 text-xs font-normal text-foreground/80">
            {activeFilterCount > 0
              ? `${activeFilterCount} aplicados`
              : "Sin filtros"}
            <span
              aria-hidden="true"
              className="h-2 w-2 rotate-45 border-b border-r border-foreground/60 transition-transform duration-200 group-open:-rotate-[135deg]"
            />
          </span>
        </summary>

        <div className="flex flex-col gap-3 border-t border-border py-3">
          <nav aria-label="Orden" className="flex flex-wrap items-center gap-2">
            <span aria-hidden="true" className="text-sm text-foreground/80">
              Orden
            </span>
            {orders.map(({ value, label }) => (
              <Link
                key={value}
                href={buildPageHref(basePath, query, { order: value, page: 1 })}
                scroll={false}

                className={chipClass(order === value)}
              >
                {label}
                {order === value && <span className="text-xs">· Aplicado</span>}
              </Link>
            ))}
          </nav>

          <nav aria-label="Fecha de publicación" className="flex flex-wrap items-center gap-2">
            <span aria-hidden="true" className="text-sm text-foreground/80">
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

                  className={chipClass(active)}
                >
                  {label}
                  {active && <span className="text-xs">· Aplicado</span>}
                </Link>
              );
            })}
          </nav>

          <nav aria-label="Tipo de ubicación" className="flex flex-wrap items-center gap-2">
            <span aria-hidden="true" className="text-sm text-foreground/80">
              Tipo de ubicación
            </span>
            {LOCATION_KIND_OPTIONS.map(({ value, label }) => (
              <Link
                key={value}
                href={buildPageHref(basePath, query, {
                  kind: kind === value ? undefined : value,
                  page: 1,
                })}
                scroll={false}

                className={chipClass(kind === value)}
              >
                {label}
                {kind === value && <span className="text-xs">· Aplicado</span>}
              </Link>
            ))}
          </nav>

          {tags.length > 0 ? (
            <nav aria-label="Etiquetas" className="flex flex-wrap items-center gap-2">
              <span aria-hidden="true" className="text-sm text-foreground/80">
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

                    className={chipClass(active)}
                  >
                    {tag}
                    {active && <span className="text-xs">· Aplicado</span>}
                    <span className="ml-1.5 text-xs opacity-70">{count}</span>
                  </Link>
                );
              })}
            </nav>
          ) : null}

          {categories.length > 0 ? (
            <nav aria-label="Categoría" className="flex flex-wrap items-center gap-2">
              <span aria-hidden="true" className="text-sm text-foreground/80">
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

                  className={chipClass(category === entry.slug)}
                >
                  {entry.label}
                  {category === entry.slug && <span className="text-xs">· Aplicado</span>}
                  <span className="ml-1.5 text-xs opacity-70">{entry.count}</span>
                </Link>
              ))}
            </nav>
          ) : null}
        </div>
      </details>

      <p className="px-1 text-xs text-foreground/80" aria-live="polite">
        {total === 1 ? "1 aviso" : `${total} avisos`}
      </p>
    </div>
  );
}

export function ListingGrid({
  page,
  query,
  emptyAction,
  filtered,
}: {
  page: ListingPage;
  query: Record<string, string | number | undefined>;
  emptyAction: { href: string; label: string };
  filtered: boolean;
}) {
  if (page.items.length === 0) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-card border border-dashed border-border bg-white/60 px-6 py-14 text-center">
        <CloverLogo size={56} title="Sin resultados" />
        <div>
          <p className="font-semibold text-foreground">
            {filtered ? "Todavía no hay avisos que coincidan" : "Todavía no hay avisos de este tipo"}
          </p>
          <p className="mt-1 text-foreground/80">
            {filtered ? "Probá con otras palabras o quitá los filtros." : "Podés seguir buscando o publicar si perdiste o encontraste algo."}
          </p>
        </div>
        <Link href={emptyAction.href} className="inline-flex min-h-11 items-center justify-center rounded-full bg-primary-dark px-5 text-sm font-semibold text-white hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">{emptyAction.label}</Link>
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
    </>
  );
}
