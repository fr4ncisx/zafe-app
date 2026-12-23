import type { Metadata } from "next";
import { connection } from "next/server";

import { SignInPrompt } from "@/components/account/SignInPrompt";
import { CloverLogo } from "@/components/brand/CloverLogo";
import { OwnerListings } from "./OwnerListings";
import { fetchMyListings, fetchSessionUser } from "@/lib/api-client";

export const metadata: Metadata = {
  title: "Mis avisos",
  description:
    "Los avisos que publicaste con tu cuenta, para verlos sin buscar tu enlace privado.",
  robots: { index: false, follow: true },
};

export default async function MyListingsPage() {
  await connection();

  const session = await fetchSessionUser();

  if (!session) {
    return (
      <section className="flex flex-col items-center gap-4 py-14 text-center">
        <CloverLogo size={56} title="Zafé" />
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Mis avisos
          </h1>
          <p className="max-w-sm text-foreground/80">
            Entrá con tu cuenta para ver los avisos que publicaste, sin buscar
            el enlace privado.
          </p>
        </div>
        <SignInPrompt reason="Entrá con tu correo o con tu cuenta de Google para ver tus avisos." />
      </section>
    );
  }

  const listings = await fetchMyListings();
  return (
    <section className="flex flex-col gap-6">
      <OwnerListings listings={listings} />
    </section>
  );
}
