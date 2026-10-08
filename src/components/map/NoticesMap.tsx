"use client";

import L from "leaflet";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  useMap,
  useMapEvents,
} from "react-leaflet";
import { Bus, Eye, MapPin, MessageCircle, Package, Search } from "lucide-react";

import "leaflet/dist/leaflet.css";

import { cartoTileUrl, hasCartoApiKey } from "@/lib/map-tiles";
import { listingPath } from "@/lib/slug";
import {
  computeClusters,
  type ClusterGroup,
  type ClusterableItem,
} from "@/lib/map-clustering";
import type { PublicListing } from "@/services/listing-queries";

const ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>';
const SANTA_FE_CENTER: [number, number] = [-31.6333, -60.7];

const METROPOLITAN_TRANSIT_NOTICES: ClusterableItem[] = [
  {
    id: "transit-c-verde-1",
    title: "Mochila escolar azul con cuadernos",
    type: "LOST",
    locationLabel: "Santo Tomé • Centro (Plaza 7 de Marzo)",
    lat: -31.6661,
    lng: -60.7678,
    photoUrl: "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=600&q=80",
    routeId: "linea-c-verde",
    routeName: "Línea C Verde",
  },
  {
    id: "transit-c-verde-2",
    title: "Billetera marrón con DNI y SUBE",
    type: "FOUND",
    locationLabel: "Sauce Viejo • Aeropuerto de Sauce Viejo",
    lat: -31.7082,
    lng: -60.8094,
    photoUrl: "https://images.unsplash.com/photo-1627123424574-724758594e93?w=600&q=80",
    routeId: "linea-c-verde",
    routeName: "Línea C Verde",
  },
  {
    id: "transit-c-negra-1",
    title: "Juego de llaves con cinta roja",
    type: "LOST",
    locationLabel: "Santo Tomé • Barrio Loyola (Av. Richieri)",
    lat: -31.675,
    lng: -60.758,
    photoUrl: "https://images.unsplash.com/photo-1582139329536-e7284fece509?w=600&q=80",
    routeId: "linea-c-negra",
    routeName: "Línea C Negra",
  },
  {
    id: "transit-costa-1",
    title: "Buzo deportivo negro talle M",
    type: "FOUND",
    locationLabel: "Colastiné Norte • Tramo Ruta 1 (km 2)",
    lat: -31.623,
    lng: -60.605,
    photoUrl: "https://images.unsplash.com/photo-1556905055-8f358a7a47b2?w=600&q=80",
    routeId: "linea-2-costa",
    routeName: "Línea 2 a la Costa",
  },
  {
    id: "transit-costa-2",
    title: "Mochila infantil con cartuchera",
    type: "LOST",
    locationLabel: "San José del Rincón • Centro (Plaza Brigadier López)",
    lat: -31.6064,
    lng: -60.5675,
    photoUrl: "https://images.unsplash.com/photo-1577733966973-d680bffd2e80?w=600&q=80",
    routeId: "linea-continental-costa",
    routeName: "Continental Costa",
  },
  {
    id: "transit-10-1",
    title: "Celular con funda transparente",
    type: "FOUND",
    locationLabel: "Santa Fe • Barrio Centro (Peatonal San Martín)",
    lat: -31.6491,
    lng: -60.7074,
    photoUrl: "https://images.unsplash.com/photo-1580910051074-3eb694886505?w=600&q=80",
    routeId: "linea-10",
    routeName: "Línea 10",
  },
  {
    id: "transit-14-1",
    title: "Lentes de sol con estuche rígido",
    type: "LOST",
    locationLabel: "Santa Fe • Barrio Candioti Sur (Sarmiento)",
    lat: -31.639,
    lng: -60.694,
    photoUrl: "https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=600&q=80",
    routeId: "linea-14",
    routeName: "Línea 14",
  },
  {
    id: "transit-recreo-1",
    title: "Carpeta con documentación laboral",
    type: "LOST",
    locationLabel: "Recreo • Centro (Cruce Ruta 11)",
    lat: -31.542,
    lng: -60.732,
    photoUrl: null,
    routeId: "linea-recreo",
    routeName: "Línea Recreo",
  },
  {
    id: "transit-monte-vera-1",
    title: "Campera rompeviento verde",
    type: "FOUND",
    locationLabel: "Monte Vera • Centro (Plaza San Martín)",
    lat: -31.5561,
    lng: -60.6782,
    photoUrl: "https://images.unsplash.com/photo-1544441893-675973e31985?w=600&q=80",
    routeId: "linea-continental-monte-vera",
    routeName: "Continental Monte Vera",
  },
];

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

  let innerHtml = "";

  if (item.photoUrl) {
    innerHtml = `<img src="${escapeHtml(item.photoUrl)}" alt="${safeTitle}" class="zafe-map-marker__img" loading="lazy" />`;
  } else if (item.type === "LOST") {
    innerHtml = `<div class="zafe-map-marker__fallback"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg></div>`;
  } else {
    innerHtml = `<div class="zafe-map-marker__fallback"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line></svg></div>`;
  }

  return L.divIcon({
    className: "zafe-map-marker-wrap",
    html: `<div class="zafe-map-marker" title="${safeTitle}">${innerHtml}</div>`,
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

export function NoticesMap() {
  const [activeZoom, setActiveZoom] = useState<number>(12);
  const [dbListings, setDbListings] = useState<ClusterableItem[]>([]);
  const [usePublicFallback, setUsePublicFallback] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/posts?limit=50&includeResolved=false")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { items?: PublicListing[] } | null) => {
        if (data?.items) {
          const mapped: ClusterableItem[] = data.items.map((listing) => ({
            id: listing.id,
            lat: listing.lat,
            lng: listing.lng,
            title: listing.title,
            type: listing.type,
            locationLabel: listing.locationLabel,
            photoUrl: listing.photoUrl,
          }));

          setDbListings(mapped);
        }
      })
      .catch(() => {})
      .finally(() => {
        setLoading(false);
      });
  }, []);

  const allItems = useMemo<ClusterableItem[]>(() => {
    return [...METROPOLITAN_TRANSIT_NOTICES, ...dbListings];
  }, [dbListings]);

  const clusters = useMemo<ClusterGroup[]>(
    () => computeClusters(allItems, activeZoom, 50),
    [allItems, activeZoom],
  );

  const handleClusterClick = useCallback(
    (map: L.Map, cluster: ClusterGroup) => {
      const bounds = L.latLngBounds(
        cluster.items.map((item) => [item.lat, item.lng] as [number, number]),
      );

      map.fitBounds(bounds.pad(0.35), { maxZoom: 16, animate: true });
    },
    [],
  );

  return (
    <div className="relative h-full w-full overflow-hidden rounded-card border border-borde bg-white shadow-card">
      <MapContainer
        center={SANTA_FE_CENTER}
        zoom={12}
        scrollWheelZoom
        className="h-full w-full"
      >
        <TileLayer
          url={cartoTileUrl(usePublicFallback)}
          attribution={ATTRIBUTION}
          maxZoom={19}
          eventHandlers={{
            tileerror: () => {
              if (hasCartoApiKey) {
                setUsePublicFallback(true);
              }
            },
          }}
        />
        <MapZoomTracker onZoomChange={setActiveZoom} />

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
              position={[item.lat, item.lng]}
              icon={createSingleMarkerIcon(item)}
            >
              <Popup className="zafe-map-popup" minWidth={260} maxWidth={300}>
                <article className="flex flex-col gap-2.5">
                  {item.photoUrl ? (
                    <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg bg-borde/20">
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
                          ? "bg-perdido text-white"
                          : "bg-encontrado text-white"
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

                  <h2 className="text-sm font-semibold leading-snug text-texto">
                    {item.title}
                  </h2>

                  {item.routeName ? (
                    <div className="flex flex-col gap-1 rounded-lg border border-borde bg-fondo p-2.5 text-xs text-texto">
                      <div className="flex items-center gap-1.5 font-semibold text-texto">
                        <Bus className="h-3.5 w-3.5 text-primary" />
                        <span>{item.routeName}</span>
                      </div>
                      <div className="flex items-start gap-1.5 text-texto/80">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-primary mt-0.5" />
                        <span className="leading-snug">Zona aproximada: {item.locationLabel}</span>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start gap-1.5 text-xs text-texto/80">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-primary mt-0.5" />
                      <span className="leading-snug">{item.locationLabel}</span>
                    </div>
                  )}

                  <div className="flex items-center gap-2 pt-1 border-t border-borde">
                    <Link
                      href={listingPath(item.id, item.title)}
                      className="zafe-map-popup-btn-primary inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-primary px-3 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-primary-dark"
                    >
                      <Eye className="h-3.5 w-3.5 text-white" />
                      <span>Ver aviso</span>
                    </Link>
                    <Link
                      href={listingPath(item.id, item.title)}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-borde bg-white px-3 py-2 text-xs font-semibold text-texto shadow-sm transition-colors hover:border-primary hover:text-primary"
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

      {loading ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-fondo/60 text-sm font-medium text-texto">
          Cargando mapa de avisos…
        </div>
      ) : null}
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
      icon={icon}
      eventHandlers={{
        click: () => onExpand(map, cluster),
      }}
    />
  );
}
