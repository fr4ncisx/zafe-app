"use client";

import L from "leaflet";
import { MapTiles, MapTileFeedback } from "./MapTiles";
import { useEffect, useState } from "react";
import { Circle, MapContainer, Marker, useMap } from "react-leaflet";

import "leaflet/dist/leaflet.css";

import type { ListingGeometry } from "@/types/listing";

const pointIcon = L.divIcon({
  className: "zafe-pin",
  html: "<span></span>",
  iconSize: [20, 20],
  iconAnchor: [10, 10],
});

function FrameShape({ geometry }: { geometry: ListingGeometry }) {
  const map = useMap();

  useEffect(() => {
    map.setView([geometry.lat, geometry.lng], geometry.kind === "ROUTE" ? 13 : 15);
  }, [geometry, map]);

  return null;
}

export default function ReadOnlyMap({ geometry }: { geometry: ListingGeometry }) {
  const [tilesFailed, setTilesFailed] = useState(false);
  const [tileRevision, setTileRevision] = useState(0);
  const center: [number, number] = [geometry.lat, geometry.lng];

  return (
    <div className="flex flex-col gap-2">
      <MapContainer
        center={center}
        zoom={geometry.kind === "ROUTE" ? 13 : 15}
        scrollWheelZoom={false}
        dragging={false}
        doubleClickZoom={false}
        zoomControl={false}
        className="h-64 w-full overflow-hidden rounded-card border border-border"
      >
        <MapTiles mode={"streets"} revision={tileRevision} maxZoom={19} onFailure={setTilesFailed} />
        <FrameShape geometry={geometry} />

        <Marker position={center} icon={pointIcon} title="Ubicación del aviso" interactive={false} keyboard={false} />
        {geometry.kind === "AREA" && geometry.radiusM ? (
          <Circle
            center={center}
            radius={geometry.radiusM}
            pathOptions={{ color: "var(--color-found-map)", fillOpacity: 0.14, weight: 2 }}
          />
        ) : null}
      </MapContainer>
      {tilesFailed && <MapTileFeedback retry={() => { setTilesFailed(false); setTileRevision((current) => current + 1); }} />}

    </div>
  );
}
