"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { ListingCard } from "@/components/listings/ListingCard";
import type { ListingPage, PublicListing } from "@/types/listing";

const LOAD_AHEAD_PX = 480;

type InfiniteListingGridProps = {
  initialPage: ListingPage;
  query: Record<string, string | number | undefined>;
};

function queryString(
  query: InfiniteListingGridProps["query"],
  page: number,
  limit: number,
) {
  const params = new URLSearchParams();

  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") {
      params.set(key, String(value));
    }
  }

  params.set("page", String(page));
  params.set("limit", String(limit));
  return params.toString();
}

export function InfiniteListingGrid({
  initialPage,
  query,
}: InfiniteListingGridProps) {
  const [items, setItems] = useState<PublicListing[]>(initialPage.items);
  const [page, setPage] = useState(initialPage.page);
  const [totalPages, setTotalPages] = useState(initialPage.totalPages);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const loadMoreRef = useRef<HTMLDivElement>(null);
  const pageRef = useRef(initialPage.page);
  const totalPagesRef = useRef(initialPage.totalPages);
  const loadingRef = useRef(false);
  const loadErrorRef = useRef(false);
  const requestRef = useRef<AbortController | null>(null);
  const [previousInitialPage, setPreviousInitialPage] = useState(initialPage);

  if (previousInitialPage !== initialPage) {
    setPreviousInitialPage(initialPage);
    setItems(initialPage.items);
    setPage(initialPage.page);
    setTotalPages(initialPage.totalPages);
    setLoading(false);
    setLoadError(false);
  }

  useEffect(() => {
    const request = requestRef.current;
    requestRef.current = null;
    request?.abort();
    loadingRef.current = false;
    loadErrorRef.current = false;
    pageRef.current = initialPage.page;
    totalPagesRef.current = initialPage.totalPages;
  }, [initialPage]);

  const loadNextPage = useCallback(
    async (retry = false) => {
      if (
        loadingRef.current ||
        pageRef.current >= totalPagesRef.current ||
        (loadErrorRef.current && !retry)
      ) {
        return;
      }

      const nextPageNumber = pageRef.current + 1;
      const controller = new AbortController();
      requestRef.current = controller;
      loadingRef.current = true;
      loadErrorRef.current = false;
      setLoading(true);
      setLoadError(false);

      try {
        const response = await fetch(
          `/api/posts?${queryString(query, nextPageNumber, initialPage.limit)}`,
          {
            headers: { Accept: "application/json" },
            signal: controller.signal,
          },
        );

        if (!response.ok) {
          throw new Error(`Could not load page ${nextPageNumber}: ${response.status}`);
        }

        const nextPage = (await response.json()) as ListingPage;
        if (controller.signal.aborted) {
          return;
        }

        setItems((current) => {
          const existing = new Set(current.map((item) => item.id));
          return [
            ...current,
            ...nextPage.items.filter((item) => !existing.has(item.id)),
          ];
        });
        pageRef.current = nextPage.page;
        totalPagesRef.current = nextPage.totalPages;
        setPage(nextPage.page);
        setTotalPages(nextPage.totalPages);
      } catch (error: unknown) {
        if (!controller.signal.aborted) {
          console.error("Could not load more notices.", error);
          loadErrorRef.current = true;
          setLoadError(true);
        }
      } finally {
        if (requestRef.current === controller) {
          requestRef.current = null;
          loadingRef.current = false;
          setLoading(false);
        }
      }
    },
    [initialPage.limit, query],
  );

  useEffect(() => {
    const target = loadMoreRef.current;

    if (!target || page >= totalPages) {
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          void loadNextPage();
        }
      },
      { rootMargin: `${LOAD_AHEAD_PX}px 0px` },
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [loadNextPage, page, totalPages]);

  useEffect(
    () => () => {
      const request = requestRef.current;
      requestRef.current = null;
      loadingRef.current = false;
      loadErrorRef.current = false;
      request?.abort();
    },
    [],
  );

  if (items.length === 0) {
    return null;
  }

  return (
    <>
      <ul
        aria-label="Avisos publicados"
        className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3"
      >
        {items.map((listing, index) => (
          <li key={listing.id} className="flex">
            <div className="flex w-full">
              <ListingCard listing={listing} eager={index < 3} />
            </div>
          </li>
        ))}
      </ul>

      {page < totalPages ? (
        <>
          <div aria-hidden="true" className="h-1" ref={loadMoreRef} />
          {loading ? (
            <p aria-live="polite" className="py-3 text-center text-sm text-foreground/80" role="status">
              Cargando más avisos…
            </p>
          ) : null}
          {loadError ? (
            <div className="flex flex-col items-center gap-2 py-3 text-center">
              <p className="text-sm text-foreground/80">No pudimos cargar más avisos.</p>
              <button
                className="rounded-full border border-border bg-white px-4 py-2 text-sm font-medium text-foreground hover:bg-border/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                onClick={() => void loadNextPage(true)}
                type="button"
              >
                Reintentar
              </button>
            </div>
          ) : null}
        </>
      ) : null}
    </>
  );
}
