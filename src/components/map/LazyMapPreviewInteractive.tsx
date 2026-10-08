"use client";

import dynamic from "next/dynamic";

const MapPreviewInteractive = dynamic(
  () =>
    import("@/components/map/MapPreviewInteractive").then(
      (m) => m.MapPreviewInteractive,
    ),
  {
    ssr: false,
    loading: () => (
      <div className="h-full w-full animate-pulse rounded-card border border-borde bg-borde/40" />
    ),
  },
);

export function LazyMapPreviewInteractive() {
  return <MapPreviewInteractive />;
}
