"use client";

import dynamic from "next/dynamic";
import type { PublicListing } from "@/services/listing-queries";

const NoticesMap = dynamic(() => import("@/components/map/NoticesMap").then((module) => module.NoticesMap), {
  ssr: false,
  loading: () => (
    <div className="h-[min(72svh,680px)] min-h-[480px] animate-pulse rounded-card border border-borde bg-borde/40" />
  ),
});

type LazyNoticesMapProps = {
  initialListings?: PublicListing[];
};

export function LazyNoticesMap({ initialListings }: LazyNoticesMapProps) {
  return <NoticesMap initialListings={initialListings} />;
}

