"use client";

import L from "leaflet";
import { useEffect, useMemo, useState } from "react";
import {
  Circle,
  MapContainer,
  Marker,
  Polyline,
  TileLayer,
  useMap,
  useMapEvents,
} from "react-leaflet";

import "leaflet/dist/leaflet.css";

import type { LocationValue } from "@/components/publish/types";
import { cartoTileUrl, hasCartoApiKey } from "@/lib/map-tiles";

const ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>';

/** Marker built from CSS instead of an image asset, which keeps the CSP tight. */
const pointIcon = L.divIcon({
  className: "zafe-pin",
  html: "<span></span>",
  iconSize: [20, 20],
  iconAnchor: [10, 10],
});

function vertexIcon(index: number) {
  return L.divIcon({
    className: "zafe-pin zafe-pin--vertex",
    html: `<span>${index + 1}</span>`,
    iconSize: [22, 22],
    iconAnchor: [11, 11],
  });
}

function ClickHandler({
  kind,
  onPick,
  onAppendVertex,
}: {
  kind: LocationValue["kind"];
  onPick: (lat: number, lng: number) => void;
  onAppendVertex: (lat: number, lng: number) => void;
}) {
  useMapEvents({
    click(event) {
      const { lat, lng } = event.latlng;

      if (kind === "ROUTE") {
        onAppendVertex(lat, lng);

        return;
      }

      onPick(lat, lng);
    },
  });

  return null;
}

/** Keeps the viewport on the shape the user is drawing. */
function FitView({ line }: { line: [number, number][] }) {
  const map = useMap();

  useEffect(() => {
    if (line.length > 1) {
      map.fitBounds(
        L.latLngBounds(line.map(([lng, lat]) => L.latLng(lat, lng))).pad(0.2),
      );
    }
  }, [line, map]);

  return null;
}

type MapPickerProps = {
  value: LocationValue;
  onChange: (next: LocationValue) => void;
};

export default function MapPicker({ value, onChange }: MapPickerProps) {
  const line = value.line ?? [];
  const [usePublicFallback, setUsePublicFallback] = useState(false);

  const center = useMemo<[number, number]>(
    () => [value.lat, value.lng],
    [value.lat, value.lng],
  );

  return (
    <div className="flex flex-col gap-2">
      <MapContainer
        center={center}
        zoom={13}
        scrollWheelZoom={false}
        className="h-72 w-full rounded-card border border-borde"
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
        <ClickHandler
          kind={value.kind}
          onPick={(lat, lng) => onChange({ ...value, lat, lng })}
          onAppendVertex={(lat, lng) =>
            onChange({
              ...value,
              lat,
              lng,
              line: [...line, [lng, lat]],
              routeId: undefined,
            })
          }
        />
        <FitView line={line} />

        {value.kind === "ROUTE" ? (
          <>
            {line.length > 1 ? (
              <Polyline
                positions={line.map(([lng, lat]) => [lat, lng] as [number, number])}
                pathOptions={{ color: "#15803d", weight: 4, opacity: 0.85 }}
              />
            ) : null}
            {line.map(([lng, lat], index) => (
              <Marker
                key={`${lat}-${lng}-${index}`}
                position={[lat, lng]}
                icon={vertexIcon(index)}
              />
            ))}
          </>
        ) : (
          <>
            <Marker position={[value.lat, value.lng]} icon={pointIcon} />
            {value.kind === "AREA" ? (
              <Circle
                center={[value.lat, value.lng]}
                radius={value.radiusM ?? 300}
                pathOptions={{ color: "#15803d", fillOpacity: 0.12, weight: 2 }}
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
