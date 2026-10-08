"use client";

import L from "leaflet";
import { useEffect, useState } from "react";
import { Circle, MapContainer, Marker, Polyline, TileLayer, useMap } from "react-leaflet";

import "leaflet/dist/leaflet.css";

import type { ListingGeometry } from "@/services/listing-queries";
import { cartoTileUrl, hasCartoApiKey } from "@/lib/map-tiles";

const ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>';

const pointIcon = L.divIcon({
  className: "zafe-pin",
  html: "<span></span>",
  iconSize: [20, 20],
  iconAnchor: [10, 10],
});

/** Frames the shape once it is known, without allowing the user to move it. */
function FrameShape({ geometry }: { geometry: ListingGeometry }) {
  const map = useMap();

  useEffect(() => {
    if (geometry.kind === "ROUTE" && geometry.line && geometry.line.length > 1) {
      map.fitBounds(
        L.latLngBounds(
          geometry.line.map(([lng, lat]) => L.latLng(lat, lng)),
        ).pad(0.25),
      );

      return;
    }

    map.setView([geometry.lat, geometry.lng], 15);
  }, [geometry, map]);

  return null;
}

export default function ReadOnlyMap({ geometry }: { geometry: ListingGeometry }) {
  const center: [number, number] = [geometry.lat, geometry.lng];
  const [usePublicFallback, setUsePublicFallback] = useState(false);

  return (
    <div className="flex flex-col gap-2">
      <MapContainer
        center={center}
        zoom={15}
        scrollWheelZoom={false}
        dragging={false}
        doubleClickZoom={false}
        zoomControl={false}
        className="h-64 w-full overflow-hidden rounded-card border border-borde"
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
      <FrameShape geometry={geometry} />

        {geometry.kind === "ROUTE" && geometry.line ? (
          <>
            {geometry.line.length > 1 ? (
              <Polyline
                positions={geometry.line.map(
                  ([lng, lat]) => [lat, lng] as [number, number],
                )}
                pathOptions={{ color: "#15803d", weight: 5, opacity: 0.9 }}
              />
            ) : null}
            {geometry.line.map(([lng, lat], index) => (
              <Marker
                key={`${lat}-${lng}-${index}`}
                position={[lat, lng]}
                icon={pointIcon}
              />
            ))}
          </>
        ) : (
          <>
            <Marker position={center} icon={pointIcon} />
            {geometry.kind === "AREA" && geometry.radiusM ? (
              <Circle
                center={center}
                radius={geometry.radiusM}
                pathOptions={{ color: "#15803d", fillOpacity: 0.14, weight: 2 }}
              />
            ) : null}
          </>
        )}
      </MapContainer>
      {process.env.NODE_ENV !== "production" &&
      hasCartoApiKey &&
      usePublicFallback ? (
        <p className="text-xs text-texto/60" role="status">
          No se pudo validar la clave de mapas; se usa el mapa público.
        </p>
      ) : null}
    </div>
  );
}
