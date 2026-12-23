import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowLeft } from "lucide-react";

import { LazyNoticesMap } from "@/components/map/LazyNoticesMap";
import { ListingChangeListener } from "@/components/listings/ListingChangeListener";
import { fetchListingsPage } from "@/lib/api-client";

export const metadata: Metadata = {
  title: "Mapa de avisos",
  description:
    "Mapa interactivo con los avisos perdidos y encontrados de Santa Fe y el área metropolitana.",
  robots: { index: false, follow: true },
};

export default async function MapPage() {
  await connection();

  const listings = await fetchListingsPage(
    new URLSearchParams({
      limit: "50",
      includeResolved: "false",
      page: "1",
      order: "recent",
    }),
  );

  return (
    <section className="zafe-map-page flex w-full flex-col gap-2 overflow-hidden">
      <div className="flex items-center justify-between gap-3 px-1">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-foreground sm:text-xl">
            Mapa de avisos
          </h1>
          <p className="hidden text-xs text-foreground/80 sm:block">
            Elegí un aviso en el mapa para ver los detalles y contactar a quien lo publicó.
          </p>
        </div>
        <Link
          href="/"
          className="group inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border-control bg-white px-3.5 py-2 text-sm font-semibold text-foreground transition-colors duration-150 hover:border-primary hover:text-primary active:scale-95"
        >
          <ArrowLeft className="h-3.5 w-3.5 text-foreground/80 transition-transform duration-150 group-hover:-translate-x-0.5 group-hover:text-primary" />
          <span>Volver al inicio</span>
        </Link>
      </div>

      <div className="min-h-0 flex-1 w-full">
        <ListingChangeListener />
        <LazyNoticesMap initialPage={listings} />
      </div>
    </section>
  );
}

