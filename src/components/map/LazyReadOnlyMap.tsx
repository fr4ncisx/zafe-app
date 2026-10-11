"use client";

import dynamic from "next/dynamic";

import { Skeleton } from "@/components/ui/Skeleton";
import type { ListingGeometry } from "@/services/listing-queries";

/**
 * Leaflet touches `window`, so it can only load in the browser. The `ssr: false`
 * option is not allowed inside a Server Component, which is why this wrapper is
 * a Client Component and the server page renders this instead of the map.
 */
const ReadOnlyMap = dynamic(() => import("@/components/map/ReadOnlyMap"), {
  ssr: false,
  loading: () => (
    <div
      aria-busy="true"
      aria-label="Cargando mapa del aviso"
      className="relative h-64 w-full overflow-hidden rounded-card border border-borde"
      role="status"
    >
      <Skeleton className="absolute inset-0 rounded-card" />
    </div>
  ),
});

export function LazyReadOnlyMap({ geometry }: { geometry: ListingGeometry }) {
  return <ReadOnlyMap geometry={geometry} />;
}
