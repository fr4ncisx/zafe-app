"use client";

import L from "leaflet";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  Circle,
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  useMap,
} from "react-leaflet";

import "leaflet/dist/leaflet.css";

import { cartoTileUrl, hasCartoApiKey } from "@/lib/map-tiles";
import { listingPath } from "@/lib/slug";
import type { PublicListing } from "@/services/listing-queries";

const ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>';
const SANTA_FE_CENTER: [number, number] = [-31.6333, -60.7];

type MapResponse = {
  items: PublicListing[];
};

function escapeAttribute(value: string) {
  return value.replace(/["&'<>]/g, (character) => {
    const entities: Record<string, string> = {
      '"': "&quot;",
      "&": "&amp;",
      "'": "&#39;",
      "<": "&lt;",
      ">": "&gt;",
    };

    return entities[character];
  });
}

function listingMarker(listing: PublicListing) {
  const stateClass =
    listing.type === "LOST" ? "zafe-map-marker--lost" : "zafe-map-marker--found";
  const image = listing.photoUrl
    ? `background-image:url("${escapeAttribute(listing.photoUrl)}")`
    : "";

  return L.divIcon({
    className: "zafe-map-marker-wrap",
    html: `<span class="zafe-map-marker ${stateClass}" style="${image}" aria-hidden="true">${
      listing.photoUrl ? "" : "Sin foto"
    }</span>`,
    iconSize: [52, 52],
    iconAnchor: [26, 26],
    popupAnchor: [0, -28],
  });
}

function FitListings({ listings }: { listings: PublicListing[] }) {
  const map = useMap();

  useEffect(() => {
    if (listings.length === 0) {
      map.setView(SANTA_FE_CENTER, 12);
      return;
    }

    const bounds = L.latLngBounds(
      listings.map((listing) => [listing.lat, listing.lng] as [number, number]),
    );

    map.fitBounds(bounds.pad(0.18), { maxZoom: 14 });
  }, [listings, map]);

  return null;
}

export function NoticesMap() {
  const [listings, setListings] = useState<PublicListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [usePublicFallback, setUsePublicFallback] = useState(false);

  useEffect(() => {
    let cancelled = false;

    fetch("/api/posts?limit=50&includeResolved=false", {
      headers: { Accept: "application/json" },
    })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`Could not load map listings: ${response.status}`);
        }

        return (await response.json()) as MapResponse;
      })
      .then((data) => {
        if (!cancelled) {
          setListings(data.items);
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          console.error("Could not load the notices map.", error);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const icons = useMemo(
    () => new Map(listings.map((listing) => [listing.id, listingMarker(listing)])),
    [listings],
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="relative overflow-hidden rounded-card border border-borde bg-white shadow-card">
        <MapContainer
          center={SANTA_FE_CENTER}
          zoom={12}
          scrollWheelZoom
          className="h-[min(72svh,680px)] min-h-[480px] w-full"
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
          <FitListings listings={listings} />

          {listings.map((listing) => (
            <Marker
              key={listing.id}
              position={[listing.lat, listing.lng]}
              icon={icons.get(listing.id) ?? listingMarker(listing)}
            >
              <Popup className="zafe-map-popup" minWidth={220} maxWidth={280}>
                <article className="flex flex-col gap-2">
                  {listing.photoUrl ? (
                    <Image
                      src={listing.photoUrl}
                      alt=""
                      width={248}
                      height={150}
                      className="h-32 w-full rounded-lg object-contain"
                    />
                  ) : null}
                  <span
                    className={`w-fit rounded-full px-2.5 py-1 text-xs font-semibold ${
                      listing.type === "LOST"
                        ? "bg-perdido text-white"
                        : "bg-encontrado text-white"
                    }`}
                  >
                    {listing.type === "LOST" ? "Perdido" : "Encontrado"}
                  </span>
                  <h2 className="text-base font-semibold text-texto">
                    {listing.title}
                  </h2>
                  <p className="line-clamp-2 text-sm text-texto/70">
                    {listing.locationLabel}
                  </p>
                  <Link
                    href={listingPath(listing.id, listing.title)}
                    className="inline-flex w-fit rounded-full bg-primary px-3 py-2 text-sm font-semibold text-white hover:bg-primary-dark"
                  >
                    Ver aviso
                  </Link>
                </article>
              </Popup>
            </Marker>
          ))}
          {listings.map((listing) =>
            listing.locationKind === "AREA" && listing.radiusM ? (
              <Circle
                key={`${listing.id}-area`}
                center={[listing.lat, listing.lng]}
                radius={listing.radiusM}
                pathOptions={{
                  color: listing.type === "LOST" ? "#b42318" : "#15803d",
                  fillOpacity: 0.08,
                  weight: 1.5,
                }}
              />
            ) : null,
          )}
        </MapContainer>

        {loading ? (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-fondo/60 text-sm font-medium text-texto">
            Cargando avisos…
          </div>
        ) : null}
        {!loading && listings.length === 0 ? (
          <div className="pointer-events-none absolute inset-x-4 top-4 rounded-card bg-white/90 p-3 text-sm text-texto shadow-card">
            Todavía no hay avisos con ubicación para mostrar.
          </div>
        ) : null}
      </div>
      {process.env.NODE_ENV !== "production" &&
      hasCartoApiKey &&
      usePublicFallback ? (
        <p className="text-xs text-texto/60" role="status">
          CARTO rechazó la clave; se usa el mapa público.
        </p>
      ) : null}
    </div>
  );
}
