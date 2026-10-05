"use client";

import dynamic from "next/dynamic";

import type { ListingGeometry } from "@/services/listing-queries";

/**
 * Leaflet touches `window`, so it can only load in the browser. The `ssr: false`
 * option is not allowed inside a Server Component, which is why this wrapper is
 * a Client Component and the server page renders this instead of the map.
 */
const ReadOnlyMap = dynamic(() => import("@/components/map/ReadOnlyMap"), {
  ssr: false,
  loading: () => (
    <div className="h-64 w-full animate-pulse rounded-card border border-borde bg-borde/40" />
  ),
});

export function LazyReadOnlyMap({ geometry }: { geometry: ListingGeometry }) {
  return <ReadOnlyMap geometry={geometry} />;
}
