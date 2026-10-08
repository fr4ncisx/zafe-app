"use client";

import { useEffect, useRef, useState } from "react";

import { ListingCard } from "@/components/listings/ListingCard";
import type { ListingPage, PublicListing } from "@/services/listing-queries";

type InfiniteListingGridProps = {
  initialPage: ListingPage;
  query: Record<string, string | number | undefined>;
};

function queryString(query: InfiniteListingGridProps["query"], page: number) {
  const params = new URLSearchParams();

  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") {
      params.set(key, String(value));
    }
  }

  params.set("page", String(page));
  params.set("limit", "15");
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
  const loadMoreRef = useRef<HTMLDivElement>(null);

  const [prevInitialPage, setPrevInitialPage] = useState(initialPage);
  if (prevInitialPage !== initialPage) {
    setPrevInitialPage(initialPage);
    setItems(initialPage.items);
    setPage(initialPage.page);
    setTotalPages(initialPage.totalPages);
  }

  useEffect(() => {
    const target = loadMoreRef.current;

    if (!target || page >= totalPages) {
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting || loading) {
          return;
        }

        setLoading(true);
        fetch(`/api/posts?${queryString(query, page + 1)}`, {
          headers: { Accept: "application/json" },
        })
          .then(async (response) => {
            if (!response.ok) {
              throw new Error(`Could not load page ${page + 1}: ${response.status}`);
            }

            return (await response.json()) as ListingPage;
          })
          .then((nextPage) => {
            setItems((current) => {
              const existing = new Set(current.map((item) => item.id));
              return [
                ...current,
                ...nextPage.items.filter((item) => !existing.has(item.id)),
              ];
            });
            setPage(nextPage.page);
            setTotalPages(nextPage.totalPages);
          })
          .catch((error: unknown) => {
            console.error("Could not load more notices.", error);
          })
          .finally(() => setLoading(false));
      },
      { rootMargin: "480px 0px" },
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [loading, page, query, totalPages]);

  if (items.length === 0) {
    return null;
  }

  return (
    <>
      <ul
        aria-label="Avisos publicados"
        className="grid grid-cols-3 gap-2 sm:gap-3"
      >
        {items.map((listing, index) => (
          <li key={listing.id} className="flex">
            <div className="flex w-full">
              <ListingCard listing={listing} priority={index < 3} />
            </div>
          </li>
        ))}
      </ul>

      {page < totalPages ? (
        <div
          aria-live="polite"
          className="flex min-h-12 items-center justify-center text-sm text-texto/60"
          ref={loadMoreRef}
        >
          {loading ? "Cargando más avisos…" : "Cargando más avisos…"}
        </div>
      ) : null}
    </>
  );
}
