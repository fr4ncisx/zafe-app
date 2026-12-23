import type { Metadata } from "next";
import { connection } from "next/server";

import { PublishForm } from "@/components/publish/PublishForm";
import { fetchSessionUser } from "@/lib/api-client";

export const metadata: Metadata = {
  title: "Publicar un aviso",
  description:
    "Publicá un objeto o mascota perdida o encontrada en Santa Fe con tu cuenta, sin contraseñas.",
  alternates: { canonical: "/publish" },
};

export default async function PublishPage() {
  await connection();
  const user = await fetchSessionUser();
  const signedIn = Boolean(user);

  return (
    <section className="flex w-full flex-col">
      <h1 className="sr-only">Publicar un aviso</h1>
      <PublishForm
        initialSignedIn={signedIn}
        photoModerationPilot={process.env.PHOTO_MODERATION_PILOT === "1"}
      />
    </section>
  );
}
