import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";

import { PeachLogo } from "@/components/brand/PeachLogo";

export const metadata: Metadata = {
  title: "Mapa de avisos",
  description:
    "Mapa interactivo con los avisos perdidos y encontrados de Santa Fe. Próximamente.",
  robots: { index: false, follow: true },
};

/**
 * Phase 3 stub. The geo data is already in place: every listing carries a
 * `geography` column with a GIST index, so this page only needs the map and the
 * viewport query. Phase 1 covers the map inside the publish form and the detail
 * view, which is where a visitor actually needs it.
 */
export default async function MapPage() {
  // Rendered per request so the scripts carry the nonce from the policy.
  await connection();

  return (
    <section className="flex flex-col gap-6 py-4">
      <div className="flex flex-col gap-4">
        <PeachLogo size={44} title="Ojete" />
        <h1 className="text-3xl font-semibold tracking-tight text-texto">
          Mapa de avisos
        </h1>
        <p className="max-w-2xl text-lg text-texto/80">
          El mapa interactivo con todos los avisos de Santa Fe está en camino.
          Mientras tanto, cada aviso muestra su ubicación: un punto exacto, una
          zona aproximada o la línea de colectivo donde se perdió.
        </p>
      </div>

      <div className="flex flex-col gap-3 rounded-card border border-dashed border-borde bg-white/60 p-6">
        <p className="text-sm text-texto/70">
          Cuando esté listo vas a poder buscar por zona, dibujar un radio y ver
          los avisos que caen dentro, sin entregar tu contacto.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/"
            className="rounded-full bg-primary px-5 py-2 font-medium text-white transition-colors hover:bg-primary-dark"
          >
            Ver los avisos
          </Link>
          <Link
            href="/publish"
            className="rounded-full border border-borde bg-white px-5 py-2 font-medium text-texto hover:bg-durazno/10"
          >
            Publicar uno
          </Link>
        </div>
      </div>
    </section>
  );
}
