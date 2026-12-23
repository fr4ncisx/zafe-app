"use client";

import L from "leaflet";
import { MapTiles, MapTileFeedback } from "./MapTiles";
import { useEffect, useMemo, useState } from "react";
import {
  Circle,
  MapContainer,
  Marker,
  useMap,
  useMapEvents,
} from "react-leaflet";

import "leaflet/dist/leaflet.css";

import type { LocationValue } from "@/components/publish/types";
import { isPointInWaterBody } from "@/lib/geo-zones";
import {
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
  const [tilesFailed, setTilesFailed] = useState(false);
  const [tileRevision, setTileRevision] = useState(0);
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
        center={center}
        zoom={13}
        scrollWheelZoom={true}
        className={(className ?? "w-full rounded-card border border-border") + " min-h-0 flex-1"}
      >
        <InvalidateSize />
        <Recenter lat={value.lat} lng={value.lng} />
        <FitArea
          lat={value.lat}
          lng={value.lng}
          radiusM={value.radiusM}
          kind={value.kind}
        />
        <MapTiles mode={mapMode} revision={tileRevision} maxZoom={19} onFailure={setTilesFailed} />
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
                  color: isWater ? "var(--color-lost)" : "var(--color-found-map)",
                  fillOpacity: 0.12,
                  weight: 2,
                  interactive: false,
                }}
              />
            ) : null}
          </>
        )}
      </MapContainer>
      {tilesFailed && <MapTileFeedback retry={() => { setTilesFailed(false); setTileRevision((current) => current + 1); }} />}

    </div>
  );
}
