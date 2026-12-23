"use client";

import Link from "next/link";
import { useEffect, useMemo } from "react";
import { TileLayer, useMap } from "react-leaflet";
import type { TileEvent } from "leaflet";
import { getMapAttribution, getMapTileUrl, type MapLayerMode } from "@/lib/map-tiles";

export function MapTiles({ mode, revision, maxZoom, onFailure }: {
  mode: MapLayerMode;
  revision: number;
  maxZoom: number;
  onFailure: (failed: boolean) => void;
}) {
  const map = useMap();
  useEffect(() => {
    const observer = new ResizeObserver(() => map.invalidateSize({ pan: false, debounceMoveend: true }));
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map]);

  const events = useMemo(() => {
    const failed = new Set<HTMLElement>();
    return {
      loading: () => { failed.clear(); onFailure(false); },
      tileerror: (event: TileEvent) => { failed.add(event.tile); onFailure(true); },
      tileload: (event: TileEvent) => { failed.delete(event.tile); },
      tileunload: (event: TileEvent) => { failed.delete(event.tile); },
      load: () => onFailure(failed.size > 0),
    };
  }, [onFailure]);

  return <TileLayer key={mode + revision} url={getMapTileUrl(mode)} attribution={getMapAttribution(mode)} maxZoom={maxZoom} eventHandlers={events} />;
}

export function MapTileFeedback({ retry, listingHref }: { retry: () => void; listingHref?: string }) {
  return (
    <div role="alert" className="shrink-0 space-y-2 rounded-xl border border-border bg-white p-3 text-sm text-foreground">
      <p>No pudimos cargar el fondo del mapa.</p>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={retry} className="min-h-11 rounded-full bg-primary-dark px-4 font-semibold text-white" aria-label="Reintentar fondo del mapa">Reintentar</button>
        {listingHref && <Link href={listingHref} className="inline-flex min-h-11 items-center font-semibold text-primary-dark underline">Ver avisos en el listado</Link>}
      </div>
    </div>
  );
}
