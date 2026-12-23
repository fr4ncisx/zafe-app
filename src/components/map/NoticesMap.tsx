"use client";

import L from "leaflet";
import { MapTiles, MapTileFeedback } from "./MapTiles";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  MapContainer,
  Marker,
  Popup,
  useMap,
  useMapEvents,
} from "react-leaflet";
import { Bus, Eye, MapPin, MessageCircle, Package, Search, X } from "lucide-react";

import "leaflet/dist/leaflet.css";

import {
  type MapLayerMode,
} from "@/lib/map-tiles";
import { listingPath } from "@/lib/slug";
import {
  computeClusters,
  type ClusterGroup,
  type ClusterableItem,
} from "@/lib/map-clustering";
import type { ListingPage, PublicListing } from "@/types/listing";

const SANTA_FE_CENTER: [number, number] = [-31.6333, -60.7];
const MAX_CLUSTER_EXPANSION_ZOOM = 19;

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function createSingleMarkerIcon(item: ClusterableItem): L.DivIcon {
  const safeTitle = escapeHtml(item.title);
  const fallbackClass =
    item.type === "FOUND"
      ? "zafe-map-marker__fallback zafe-map-marker__fallback--found"
      : "zafe-map-marker__fallback";
  const fallbackIcon =
    item.type === "LOST"
      ? `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>`
      : `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line></svg>`;
  const fallbackHtml = `<div class="${fallbackClass}">${fallbackIcon}</div>`;
  const imageHtml = item.photoUrl
    ? `<img src="${escapeHtml(item.photoUrl)}" alt="" class="zafe-map-marker__img" loading="lazy" onerror="this.remove()" />`
    : "";

  return L.divIcon({
    className: "zafe-map-marker-wrap",
    html: `<div class="zafe-map-marker" title="${safeTitle}">${fallbackHtml}${imageHtml}</div>`,
    iconSize: [40, 40],
    iconAnchor: [20, 20],
    popupAnchor: [0, -22],
  });
}

function createClusterIcon(cluster: ClusterGroup): L.DivIcon {
  return L.divIcon({
    className: "zafe-map-marker-wrap",
    html: `<div class="zafe-map-cluster" title="${cluster.count} avisos en esta zona">${cluster.count}</div>`,
    iconSize: [42, 42],
    iconAnchor: [21, 21],
    popupAnchor: [0, -24],
  });
}

function MapZoomTracker({ onZoomChange }: { onZoomChange: (zoom: number) => void }) {
  const map = useMapEvents({
    zoomend() {
      onZoomChange(map.getZoom());
    },
  });

  return null;
}

type NoticesMapProps = {
  initialPage: ListingPage;
};

function toClusterableItem(listing: PublicListing): ClusterableItem {
  return {
    id: listing.id,
    lat: listing.lat,
    lng: listing.lng,
    title: listing.title,
    type: listing.type,
    locationLabel: listing.locationLabel,
    photoUrl: listing.photoUrl,
    routeName: listing.locationKind === "ROUTE" ? listing.locationLabel : undefined,
  };
}

export function NoticesMap({ initialPage }: NoticesMapProps) {
  const [activeZoom, setActiveZoom] = useState<number>(12);
  const [selectedCluster, setSelectedCluster] = useState<ClusterGroup | null>(null);
  const [dbListings, setDbListings] = useState<ClusterableItem[]>(() =>
    initialPage.items.map(toClusterableItem),
  );
  const [tilesFailed, setTilesFailed] = useState(false);
  const [tileRevision, setTileRevision] = useState(0);
  const [mapMode, setMapMode] = useState<MapLayerMode>("streets");
  const [loading, setLoading] = useState(initialPage.page < initialPage.totalPages);
  const [loadError, setLoadError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const previousPage = useRef(initialPage);
  const nextPageRef = useRef(initialPage.page + 1);
  const totalPagesRef = useRef(initialPage.totalPages);

  useEffect(() => {
    if (previousPage.current !== initialPage) {
      previousPage.current = initialPage;
      setDbListings(initialPage.items.map(toClusterableItem));
      setLoadError(false);
      nextPageRef.current = initialPage.page + 1;
      totalPagesRef.current = initialPage.totalPages;
    }
    if (nextPageRef.current > totalPagesRef.current) {
      setLoading(false);
      return;
    }

    let isActive = true;

    async function loadRemainingListings() {
      setLoading(true);
      setLoadError(false);

      try {
        while (isActive && nextPageRef.current <= totalPagesRef.current) {
          const requestedPage = nextPageRef.current;
          const response = await fetch(
            `/api/posts?page=${requestedPage}&limit=${initialPage.limit}&order=recent&includeResolved=false`,
            { headers: { Accept: "application/json" } },
          );
          if (!isActive) return;

          if (!response.ok) {
            throw new Error(`Could not load map page ${requestedPage}: ${response.status}`);
          }

          const page = (await response.json()) as ListingPage;
          if (!isActive) return;

          if (page.page !== requestedPage) {
            throw new Error(`Unexpected map page ${page.page}; expected ${requestedPage}`);
          }

          const newItems = page.items.map(toClusterableItem);

          setDbListings((current) => {
            const currentIds = new Set(current.map((listing) => listing.id));
            return [...current, ...newItems.filter((listing) => !currentIds.has(listing.id))];
          });

          nextPageRef.current = page.page + 1;
          totalPagesRef.current = page.totalPages;
        }

        if (isActive) setLoading(false);
      } catch (error: unknown) {
        if (isActive) {
          console.error("Could not load all map notices.", error);
          setLoadError(true);
          setLoading(false);
        }
      }
    }

    void loadRemainingListings();

    return () => {
      isActive = false;
    };
  }, [initialPage, retryCount]);

  const allItems = dbListings;
  const currentClusterItems = selectedCluster?.items.flatMap((item) => {
    const current = allItems.find(({ id }) => id === item.id);
    return current ? [current] : [];
  }) ?? [];

  const clusters = useMemo<ClusterGroup[]>(
    () => computeClusters(allItems, activeZoom, 50),
    [allItems, activeZoom],
  );

  const handleZoomChange = useCallback((zoom: number) => {
    setActiveZoom(zoom);
    if (zoom < MAX_CLUSTER_EXPANSION_ZOOM) setSelectedCluster(null);
  }, []);

  const handleClusterClick = useCallback(
    (map: L.Map, cluster: ClusterGroup) => {
      if (map.getZoom() >= MAX_CLUSTER_EXPANSION_ZOOM) {
        setSelectedCluster(cluster);
        return;
      }

      setSelectedCluster(null);
      const bounds = L.latLngBounds(
        cluster.items.map((item) => [item.lat, item.lng] as [number, number]),
      );

      const paddedBounds = bounds.pad(0.35);
      const targetZoom = Math.min(
        Math.max(map.getZoom() + 1, map.getBoundsZoom(paddedBounds)),
        MAX_CLUSTER_EXPANSION_ZOOM,
      );

      map.setView(paddedBounds.getCenter(), targetZoom, { animate: false });
    },
    [],
  );

  return (
    <div className="relative flex h-full w-full flex-col gap-2 overflow-hidden rounded-card border border-border bg-white shadow-card">
      <div className="relative min-h-0 w-full flex-1">
      <div className="zafe-map-controls absolute right-3 top-3 flex overflow-hidden rounded-xl border border-border-control bg-white p-0.5 shadow-card">
        <button
          type="button"
          onClick={() => setMapMode("streets")}
          className={`min-h-11 min-w-11 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
            mapMode === "streets"
              ? "bg-primary text-white"
              : "text-foreground hover:bg-neutral-100"
          }`}
        >
          Calles
        </button>
        <button
          type="button"
          onClick={() => setMapMode("satellite")}
          className={`min-h-11 min-w-11 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
            mapMode === "satellite"
              ? "bg-primary text-white"
              : "text-foreground hover:bg-neutral-100"
          }`}
        >
          Satélite
        </button>
      </div>

      <MapContainer
        center={SANTA_FE_CENTER}
        maxZoom={MAX_CLUSTER_EXPANSION_ZOOM}
        zoom={12}
        scrollWheelZoom
        className="h-full w-full"
      >
        <MapTiles mode={mapMode} revision={tileRevision} maxZoom={MAX_CLUSTER_EXPANSION_ZOOM} onFailure={setTilesFailed} />
        <MapZoomTracker onZoomChange={handleZoomChange} />

        {clusters.map((cluster) => {
          if (cluster.isCluster) {
            return (
              <ClusterMarker
                key={cluster.id}
                cluster={cluster}
                onExpand={handleClusterClick}
              />
            );
          }

          const item = cluster.items[0];

          return (
            <Marker
              key={item.id}
              title={item.title}
              position={[item.lat, item.lng]}
              icon={createSingleMarkerIcon(item)}
            >
              <Popup className="zafe-map-popup" minWidth={260} maxWidth={300}>
                <article className="flex flex-col gap-2.5">
                  {item.photoUrl ? (
                    <div className="relative aspect-4/3 w-full overflow-hidden rounded-xl bg-border/20">
                      <Image
                        src={item.photoUrl}
                        alt=""
                        width={280}
                        height={210}
                        className="h-full w-full object-cover object-center"
                      />
                    </div>
                  ) : null}

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        item.type === "LOST"
                          ? "bg-lost text-white"
                          : "bg-found text-white"
                      }`}
                    >
                      {item.type === "LOST" ? (
                        <>
                          <Search className="h-3 w-3" />
                          <span>Perdido</span>
                        </>
                      ) : (
                        <>
                          <Package className="h-3 w-3" />
                          <span>Encontrado</span>
                        </>
                      )}
                    </span>
                  </div>

                  <h2 className="text-sm font-semibold leading-snug text-foreground">
                    {item.title}
                  </h2>

                  {item.routeName ? (
                    <div className="flex flex-col gap-1 rounded-lg border border-border bg-background p-2.5 text-xs text-foreground">
                      <div className="flex items-center gap-1.5 font-semibold text-foreground">
                        <Bus className="h-3.5 w-3.5 text-primary" />
                        <span>{item.routeName}</span>
                      </div>
                      <div className="flex items-start gap-1.5 text-foreground/80">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-primary mt-0.5" />
                        <span className="leading-snug">Zona aproximada: {item.locationLabel}</span>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start gap-1.5 text-xs text-foreground/80">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-primary mt-0.5" />
                      <span className="leading-snug">{item.locationLabel}</span>
                    </div>
                  )}

                  <div className="flex items-center gap-2 pt-1 border-t border-border">
                    <Link
                  prefetch={false}
                      href={listingPath(item.id, item.title)}
                      className="zafe-map-popup-btn-primary inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-full bg-primary px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-primary-dark"
                    >
                      <Eye className="h-3.5 w-3.5 text-white" />
                      <span>Ver aviso</span>
                    </Link>
                    <Link
                  prefetch={false}
                      href={listingPath(item.id, item.title)}
                      className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-full border border-border-control bg-white px-3 py-2 text-xs font-semibold text-foreground transition-colors hover:border-primary hover:text-primary"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      <span>Contactar</span>
                    </Link>
                  </div>
                </article>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>


      {currentClusterItems.length > 0 ? (
        <section
          aria-label={`${currentClusterItems.length} avisos en esta zona`}
          className="zafe-map-cluster-panel absolute bottom-3 left-3 right-3 flex flex-col overflow-hidden rounded-card border border-border bg-white shadow-float sm:bottom-4 sm:left-auto sm:right-4 sm:top-4 sm:w-96"
        >
          <header className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-4 py-3">
            <div>
              <p className="text-xs font-semibold text-foreground/80">Avisos en esta zona</p>
              <h2 className="text-base font-bold text-foreground">
                {currentClusterItems.length} avisos
              </h2>
            </div>
            <button
              aria-label="Cerrar avisos de esta zona"
              className="flex size-11 shrink-0 items-center justify-center rounded-full bg-background text-foreground transition-colors hover:bg-border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              onClick={() => setSelectedCluster(null)}
              type="button"
            >
              <X aria-hidden="true" size={18} />
            </button>
          </header>
          <ul className="flex min-h-0 flex-col gap-1 overflow-y-auto p-2">
            {currentClusterItems.map((item) => (
              <li key={item.id}>
                <Link
                  prefetch={false}
                  className="flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  href={listingPath(item.id, item.title)}
                >
                  <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-border/50 text-primary">
                    {item.photoUrl ? (
                      <Image
                        alt=""
                        className="h-full w-full object-cover"
                        height={56}
                        src={item.photoUrl}
                        width={56}
                      />
                    ) : (
                      <MapPin aria-hidden="true" size={20} />
                    )}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span
                      className={`w-fit rounded-full px-2 py-0.5 text-xs font-semibold text-white ${
                        item.type === "LOST" ? "bg-lost" : "bg-found"
                      }`}
                    >
                      {item.type === "LOST" ? "Perdido" : "Encontrado"}
                    </span>
                    <span className="line-clamp-2 text-sm font-semibold leading-snug text-foreground">
                      {item.title}
                    </span>
                    <span className="line-clamp-1 text-xs text-foreground/75">
                      {item.locationLabel}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {loading ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-background/60 text-sm font-medium text-foreground">
          Cargando mapa de avisos…
        </div>
      ) : null}
      {loadError ? (
        <div
          className="absolute inset-x-3 bottom-3 flex items-center justify-between gap-3 rounded-xl border border-border bg-white p-3 text-sm text-foreground shadow-card"
          role="alert"
        >
          <span>No pudimos cargar todos los avisos del mapa.</span>
          <button
            className="shrink-0 rounded-full bg-primary px-3 py-2 font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            onClick={() => setRetryCount((count) => count + 1)}
            type="button"
          >
            Reintentar
          </button>
        </div>
      ) : null}
      </div>
      {tilesFailed && <MapTileFeedback retry={() => { setTilesFailed(false); setTileRevision((current) => current + 1); }} listingHref="/" />}

    </div>
  );
}

function ClusterMarker({
  cluster,
  onExpand,
}: {
  cluster: ClusterGroup;
  onExpand: (map: L.Map, cluster: ClusterGroup) => void;
}) {
  const map = useMap();
  const icon = useMemo(() => createClusterIcon(cluster), [cluster]);

  return (
    <Marker
      position={[cluster.lat, cluster.lng]}
      title={`${cluster.count} avisos en esta zona`}
      icon={icon}
      eventHandlers={{
        click: () => onExpand(map, cluster),
      }}
      />
  );
}
