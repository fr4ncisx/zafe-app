"use client";

import L from "leaflet";
import { useEffect, useMemo, useState } from "react";
import {
  Circle,
  MapContainer,
  Marker,
  TileLayer,
  useMap,
  useMapEvents,
} from "react-leaflet";

import "leaflet/dist/leaflet.css";

import type { LocationValue } from "@/components/publish/types";
import { isPointInWaterBody } from "@/lib/geo-zones";
import {
  getMapAttribution,
  getMapTileUrl,
  type MapLayerMode,
} from "@/lib/map-tiles";

const pointIcon = L.divIcon({
  className: "zafe-pin",
  html: "<span></span>",
  iconSize: [20, 20],
  iconAnchor: [10, 10],
});

const errorIcon = L.divIcon({
  className: "zafe-pin zafe-pin--error",
  html: "<span></span>",
  iconSize: [20, 20],
  iconAnchor: [10, 10],
});

function InvalidateSize() {
  const map = useMap();

  useEffect(() => {
    map.invalidateSize();
    const frame = requestAnimationFrame(() => {
      map.invalidateSize();
    });
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 250);

    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, [map]);

  return null;
}

function Recenter({ lat, lng }: { lat: number; lng: number }) {
  const map = useMap();

  useEffect(() => {
    map.setView([lat, lng]);
    if (process.env.NODE_ENV !== "production") {
      (window as unknown as { __zafeMap?: L.Map }).__zafeMap = map;
    }
  }, [lat, lng, map]);

  return null;
}

function FitArea({
  lat,
  lng,
  radiusM,
  kind,
}: {
  lat: number;
  lng: number;
  radiusM?: number;
  kind: string;
}) {
  const map = useMap();

  useEffect(() => {
    if (kind !== "AREA" || !radiusM) return;
    const center = L.latLng(lat, lng);
    const bounds = center.toBounds(radiusM * 1.4);
    map.fitBounds(bounds, { maxZoom: 16 });
  }, [lat, lng, radiusM, kind, map]);

  return null;
}

function ClickHandler({
  kind,
  onPick,
}: {
  kind: LocationValue["kind"];
  onPick: (lat: number, lng: number) => void;
}) {
  useMapEvents({
    click(event) {
      if (kind === "ROUTE") {
        return;
      }
      const { lat, lng } = event.latlng;
      onPick(lat, lng);
    },
  });

  return null;
}

type MapPickerProps = {
  value: LocationValue;
  onChange: (next: LocationValue) => void;
  onPickPoint?: (lat: number, lng: number) => void;
  className?: string;
};

export default function MapPicker({
  value,
  onChange,
  onPickPoint,
  className,
}: MapPickerProps) {
  const [mapMode, setMapMode] = useState<MapLayerMode>("streets");

  const center = useMemo<[number, number]>(
    () => [value.lat, value.lng],
    [value.lat, value.lng],
  );

  const isWater = useMemo(
    () => value.kind !== "ROUTE" && isPointInWaterBody(value.lat, value.lng),
    [value.kind, value.lat, value.lng],
  );

  return (
    <div className="relative flex h-full w-full flex-col gap-2">
      <div className="absolute right-3 top-3 z-[400] flex overflow-hidden rounded-lg border border-borde/80 bg-white/95 p-0.5 shadow-card backdrop-blur-xs">
        <button
          type="button"
          onClick={() => setMapMode("streets")}
          className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
            mapMode === "streets"
              ? "bg-primary text-white shadow-xs"
              : "text-texto hover:bg-neutral-100"
          }`}
        >
          Calles
        </button>
        <button
          type="button"
          onClick={() => setMapMode("satellite")}
          className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
            mapMode === "satellite"
              ? "bg-primary text-white shadow-xs"
              : "text-texto hover:bg-neutral-100"
          }`}
        >
          Satélite
        </button>
      </div>

      <MapContainer
        center={center}
        zoom={13}
        scrollWheelZoom={true}
        className={className ?? "h-72 w-full rounded-card border border-borde"}
      >
        <InvalidateSize />
        <Recenter lat={value.lat} lng={value.lng} />
        <FitArea
          lat={value.lat}
          lng={value.lng}
          radiusM={value.radiusM}
          kind={value.kind}
        />
        <TileLayer
          key={mapMode}
          url={getMapTileUrl(mapMode)}
          attribution={getMapAttribution(mapMode)}
          maxZoom={19}
        />
        <ClickHandler
          kind={value.kind}
          onPick={(lat, lng) => {
            if (value.kind === "ROUTE") return;
            onChange({ ...value, lat, lng });
            onPickPoint?.(lat, lng);
          }}
        />

        {value.kind === "ROUTE" ? (
          <Marker
            position={[value.lat, value.lng]}
            title="Ubicación del recorrido"
            keyboard={false}
            icon={pointIcon}
            interactive={false}
          />
        ) : (
          <>
            <Marker
              position={[value.lat, value.lng]}
              title="Ubicación del aviso: arrastrá el marcador o buscá una dirección"
              icon={isWater ? errorIcon : pointIcon}
              draggable={true}
              eventHandlers={{
                click: () => {
                  onPickPoint?.(value.lat, value.lng);
                },
                dragend: (event) => {
                  const marker = event.target as L.Marker;
                  const position = marker.getLatLng();
                  onChange({ ...value, lat: position.lat, lng: position.lng });
                  onPickPoint?.(position.lat, position.lng);
                },
              }}
            />
            {value.kind === "AREA" ? (
              <Circle
                center={[value.lat, value.lng]}
                radius={value.radiusM ?? 300}
                pathOptions={{
                  color: isWater ? "#dc2626" : "#15803d",
                  fillOpacity: 0.12,
                  weight: 2,
                  interactive: false,
                }}
              />
            ) : null}
          </>
        )}
      </MapContainer>
    </div>
  );
}
