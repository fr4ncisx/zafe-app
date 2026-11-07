import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";

import { SignInPrompt } from "@/components/account/SignInPrompt";
import { CloverLogo } from "@/components/brand/CloverLogo";
import { ListingCard } from "@/components/listings/ListingCard";
import { readSession } from "@/lib/auth";
import { runMyListings } from "@/services/listing-queries";

export const metadata: Metadata = {
  title: "Mis avisos",
  description:
    "Los avisos que publicaste con tu cuenta, para verlos sin buscar tu enlace privado.",
  robots: { index: false, follow: true },
};

export default async function MyListingsPage() {
  await connection();

  const session = await readSession();

  if (!session) {
    return (
      <section className="flex flex-col items-center gap-4 py-14 text-center">
        <CloverLogo size={56} title="Zafé" />
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-semibold tracking-tight text-texto">
            Mis avisos
          </h1>
          <p className="max-w-sm text-texto/70">
            Entrá con tu cuenta para ver los avisos que publicaste, sin buscar
            el enlace privado.
          </p>
        </div>
        <SignInPrompt reason="Entrá con tu correo o con tu cuenta de Google para ver tus avisos." />
      </section>
    );
  }

  const listings = await runMyListings(session.userId);

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight text-texto">
          Mis avisos
        </h1>
        <p className="text-texto/70">
          {listings.length === 0
            ? "Todavía no publicaste nada con esta cuenta."
            : `${listings.length} ${listings.length === 1 ? "aviso publicado" : "avisos publicados"} con esta cuenta.`}
        </p>
      </div>

      {listings.length === 0 ? (
        <div className="flex flex-col items-center gap-4 rounded-card border border-dashed border-borde bg-white/60 px-6 py-14 text-center">
          <CloverLogo size={56} title="Sin avisos" />
          <div className="flex flex-col items-center gap-4">
            <p className="font-semibold text-texto">
              Tu primer aviso está a 30 segundos
            </p>
            <Link
              href="/publish"
              className="rounded-full bg-primary px-5 py-2 font-medium text-white transition-colors hover:bg-primary-dark"
            >
              Publicar un aviso
            </Link>
          </div>
        </div>
      ) : (
        <ul aria-label="Mis avisos publicados" className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
          {listings.map((listing) => (
            <li key={listing.id} className="flex">
              <div className="flex w-full">
                <ListingCard listing={listing} imageSizes="(max-width: 640px) 50vw, 224px" />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
