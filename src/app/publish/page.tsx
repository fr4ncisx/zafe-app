import type { Metadata } from "next";
import { connection } from "next/server";

import { PublishForm } from "@/components/publish/PublishForm";
import { hasSessionCookie } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Publicar un aviso",
  description:
    "Publicá un objeto o mascota perdida o encontrada en Santa Fe en menos de 30 segundos, con tu cuenta y sin contraseñas.",
  alternates: { canonical: "/publish" },
};

export default async function PublishPage() {
  await connection();
  const signedIn = await hasSessionCookie();

  return (
    <section className="flex h-[calc(100dvh-52px-2rem)] sm:h-[calc(100dvh-52px-3rem)] w-full flex-col overflow-hidden">
      <h1 className="sr-only">Publicar un aviso</h1>
      <PublishForm initialSignedIn={signedIn} />
    </section>
  );
}
