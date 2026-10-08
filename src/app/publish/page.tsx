import type { Metadata } from "next";
import { connection } from "next/server";

import { PublishForm } from "@/components/publish/PublishForm";

export const metadata: Metadata = {
  title: "Publicar un aviso",
  description:
    "Publicá un objeto o mascota perdida o encontrada en Santa Fe en menos de 30 segundos, con tu cuenta y sin contraseñas.",
  alternates: { canonical: "/publish" },
};

export default async function PublishPage() {
  // The form is a client component and the policy hands out a nonce per request,
  // so this page has to be rendered per request. A prerendered copy would carry
  // scripts without a nonce and the browser would refuse to run them.
  await connection();

  return (
    <section className="flex flex-col gap-8">
      <div className="flex flex-col gap-3">
        <h1 className="text-3xl font-semibold tracking-tight text-texto">
          Publicar un aviso
        </h1>
        <p className="max-w-2xl text-lg text-texto/80">
          Con tu cuenta publicás un aviso en menos de 30 segundos. Al publicar
          vas a recibir un enlace privado para borrar o marcar como resuelto tu aviso.
        </p>
      </div>

      <PublishForm />
    </section>
  );
}
