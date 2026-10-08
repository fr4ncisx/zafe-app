import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Suspense } from "react";

import { CloverLogo } from "@/components/brand/CloverLogo";
import { PublishedSkeleton } from "@/components/listings/ListingSkeleton";
import { absoluteUrl } from "@/lib/site";
import { TOKEN_COOKIE, TOKEN_COOKIE_PATH, parsePendingToken } from "@/lib/token-cookie";

export const metadata: Metadata = {
  title: "Aviso publicado",
  robots: { index: false, follow: false },
};

async function consumeToken() {
  "use server";

  const jar = await cookies();

  // The path has to match the one the cookie was written with, or the browser
  // keeps it and the private link is still there after "Ya lo guardé".
  jar.delete({ name: TOKEN_COOKIE, path: TOKEN_COOKIE_PATH });

  redirect("/published");
}

export default function PublishedPage() {
  // The token lives in a cookie, which is runtime data, so the content
  // resolves inside a Suspense boundary and the shell still prerenders.
  return (
    <Suspense fallback={<PublishedSkeleton />}>
      <PublishedContent />
    </Suspense>
  );
}

async function PublishedContent() {
  const jar = await cookies();
  const pending = parsePendingToken(jar.get(TOKEN_COOKIE)?.value);
  const deleteLink = pending
    ? absoluteUrl(`/post/${pending.listingId}/delete?token=${pending.token}`)
    : null;

  return (
    <section className="flex flex-col gap-6 py-4">
      <div className="flex flex-col gap-3">
        <CloverLogo size={44} title="Zafé" />
        <h1 className="text-3xl font-semibold tracking-tight text-texto">
          Tu aviso ya está publicado
        </h1>
        <p className="max-w-2xl text-lg text-texto/80">
          Ya aparece en el listado y se puede encontrar por búsqueda.
        </p>
      </div>

      {deleteLink ? (
        <div
          role="status"
          className="flex flex-col gap-3 rounded-card border border-hoja-dark/40 bg-hoja-dark/5 p-6"
        >
          <h2 className="text-lg font-semibold text-texto">
            Guardá este enlace privado
          </h2>
          <p className="text-texto/80">
            Con tu cuenta podés borrar o marcar como resuelto el aviso. Si perdés el
            enlace privado, entrá con tu cuenta desde cualquier navegador y sigue
            gestionándolo.
          </p>
          <code className="block overflow-x-auto rounded-md border border-borde bg-white px-4 py-3 text-sm break-all text-texto">
            {deleteLink}
          </code>
          <div className="flex flex-wrap gap-2">
            <Link
              href={`/post/${pending?.listingId ?? ""}`}
              className="rounded-full border border-borde bg-white px-5 py-2 font-medium text-texto hover:bg-durazno/10"
            >
              Ver mi aviso
            </Link>
            <form action={consumeToken}>
              <button
                type="submit"
                className="rounded-full bg-primary px-5 py-2 font-medium text-white transition-colors hover:bg-primary-dark"
              >
                Ya lo guardé
              </button>
            </form>
          </div>
        </div>
      ) : (
        <div className="rounded-card border border-borde bg-white p-6">
          <p className="text-texto/80">
            El enlace privado ya no está disponible. Se muestra durante los diez
            minutos siguientes a la publicación y se descarta al ocultarlo.
            Como no hay cuentas de usuario, no hay forma de recuperarlo.
          </p>
        </div>
      )}

      <Link href="/" className="font-medium text-primary hover:underline">
        Volver al inicio
      </Link>
    </section>
  );
}
