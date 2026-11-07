import type { Metadata } from "next";
import { connection } from "next/server";

import { PublishForm } from "@/components/publish/PublishForm";
import { hasSessionCookie } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Publicar un aviso",
  description:
    "Publicá un objeto o mascota perdida o encontrada en Santa Fe con tu cuenta, sin contraseñas.",
  alternates: { canonical: "/publish" },
};

export default async function PublishPage() {
  await connection();
  const signedIn = await hasSessionCookie();

  return (
    <section className="flex w-full flex-col">
      <h1 className="sr-only">Publicar un aviso</h1>
      <PublishForm initialSignedIn={signedIn} />
    </section>
  );
}
