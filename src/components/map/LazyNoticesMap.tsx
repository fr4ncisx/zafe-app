"use client";

import dynamic from "next/dynamic";
import type { ListingPage } from "@/services/listing-queries";
import { Skeleton } from "@/components/ui/Skeleton";

const NoticesMap = dynamic(() => import("@/components/map/NoticesMap").then((module) => module.NoticesMap), {
  ssr: false,
  loading: () => (
    <div
      aria-busy="true"
      aria-label="Cargando mapa de avisos"
      className="relative h-full min-h-96 w-full overflow-hidden rounded-card border border-borde bg-fondo"
      role="status"
    >
      <Skeleton className="absolute inset-0 rounded-card" />
      <div aria-hidden="true" className="absolute left-3 top-3 flex flex-col gap-1">
        <Skeleton className="size-8 rounded-t-md border border-borde bg-white" />
        <Skeleton className="size-8 rounded-b-md border border-borde bg-white" />
      </div>
    </div>
  ),
});

type LazyNoticesMapProps = {
  initialPage: ListingPage;
};

export function LazyNoticesMap({ initialPage }: LazyNoticesMapProps) {
  return <NoticesMap initialPage={initialPage} />;
}

