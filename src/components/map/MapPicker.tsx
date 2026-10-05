"use client";

import L from "leaflet";
import { useEffect, useMemo } from "react";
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

const TILE_URL = "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png";

const ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>';

/** Marker built from CSS instead of an image asset, which keeps the CSP tight. */
const pointIcon = L.divIcon({
  className: "ojete-pin",
  html: "<span></span>",
  iconSize: [20, 20],
  iconAnchor: [10, 10],
});

function vertexIcon(index: number) {
  return L.divIcon({
    className: "ojete-pin ojete-pin--vertex",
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

  const center = useMemo<[number, number]>(
    () => [value.lat, value.lng],
    [value.lat, value.lng],
  );

  return (
    <MapContainer
      center={center}
      zoom={13}
      scrollWheelZoom={false}
      className="h-72 w-full rounded-card border border-borde"
    >
      <TileLayer url={TILE_URL} attribution={ATTRIBUTION} maxZoom={19} />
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
              pathOptions={{ color: "#c2410c", weight: 4, opacity: 0.85 }}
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
              pathOptions={{ color: "#c2410c", fillOpacity: 0.12, weight: 2 }}
            />
          ) : null}
        </>
      )}
    </MapContainer>
  );
}
