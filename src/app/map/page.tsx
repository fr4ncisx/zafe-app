import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";

import { LazyNoticesMap } from "@/components/map/LazyNoticesMap";

export const metadata: Metadata = {
  title: "Mapa de avisos",
  description:
    "Mapa interactivo con los avisos perdidos y encontrados de Santa Fe.",
  robots: { index: false, follow: true },
};

/**
 * The map is a public visual index of active notices. Contact details stay behind
 * the detail interaction and never enter the map response.
 */
export default async function MapPage() {
  // Rendered per request so the scripts carry the nonce from the policy.
  await connection();

  return (
    <section className="flex flex-col gap-6 py-4">
      <div className="flex flex-col gap-4">
        <h1 className="text-center text-3xl font-semibold tracking-tight text-texto">
          Mapa de avisos
        </h1>
        <p className="mx-auto max-w-2xl text-center text-lg text-texto/80">
          Explorá los avisos activos de Santa Fe directamente sobre el mapa.
          Tocá una imagen para ver la información pública del aviso.
        </p>
      </div>

      <LazyNoticesMap />

      <div className="flex items-center justify-center gap-4">
        <Link
          href="/"
          className="rounded-full border border-borde bg-white px-5 py-2 font-medium text-texto transition-colors hover:border-primary hover:text-primary"
        >
          Ver los avisos
        </Link>
        <Link
          href="/publish"
          className="rounded-full bg-primary px-5 py-2 font-medium text-white transition-colors hover:bg-primary-dark"
        >
          Publicar un aviso
        </Link>
      </div>
    </section>
  );
}
