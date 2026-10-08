import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowLeft } from "lucide-react";

import { LazyMapPreviewInteractive } from "@/components/map/LazyMapPreviewInteractive";

export const metadata: Metadata = {
  title: "Mapa de avisos",
  description:
    "Mapa interactivo con los avisos perdidos y encontrados de Santa Fe y el área metropolitana.",
  robots: { index: false, follow: false },
};

export default async function MapPreviewPage() {
  await connection();

  return (
    <section className="flex h-[calc(100dvh-52px-2rem)] sm:h-[calc(100dvh-52px-3rem)] w-full flex-col gap-2 overflow-hidden">
      <div className="flex items-center justify-between gap-3 px-1">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-texto sm:text-xl">
            Mapa de avisos
          </h1>
          <p className="hidden text-xs text-texto/70 sm:block">
            Elegí un aviso en el mapa para ver los detalles y contactar a quien lo publicó.
          </p>
        </div>
        <Link
          href="/"
          className="group inline-flex items-center gap-1.5 rounded-full border border-borde bg-white px-3.5 py-1.5 text-xs font-semibold text-texto shadow-xs transition-all duration-150 hover:border-primary/60 hover:text-primary active:scale-95"
        >
          <ArrowLeft className="h-3.5 w-3.5 text-texto/80 transition-all duration-150 group-hover:-translate-x-0.5 group-hover:text-primary" />
          <span>Volver al inicio</span>
        </Link>
      </div>

      <div className="min-h-0 flex-1 w-full">
        <LazyMapPreviewInteractive />
      </div>
    </section>
  );
}
