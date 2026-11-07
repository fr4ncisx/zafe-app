import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Suspense } from "react";

import { PublishedSkeleton } from "@/components/listings/ListingSkeleton";
import { absoluteUrl } from "@/lib/site";
import { TOKEN_COOKIE, TOKEN_COOKIE_PATH, parsePendingToken } from "@/lib/token-cookie";
import { CopyPrivateLinkButton } from "@/app/published/CopyPrivateLinkButton";

export const metadata: Metadata = {
  title: "Avisos y enlace privado",
  robots: { index: false, follow: false },
};

async function consumeToken() {
  "use server";

  const jar = await cookies();

  jar.delete({ name: TOKEN_COOKIE, path: TOKEN_COOKIE_PATH });

  redirect("/published");
}

export default function PublishedPage() {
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
    <section className="flex flex-col items-center text-center gap-6 py-6 max-w-md mx-auto w-full px-4">
      <div className="flex flex-col items-center gap-2 text-center">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-texto">
          {pending ? "Tu aviso ya está publicado" : "Encontrá tus avisos"}
        </h1>
        <p className="text-sm sm:text-base text-texto/80 max-w-sm">
          {pending ? "Ya podés encontrarlo en el listado y en el mapa." : "Volvé a lo que publicaste desde tu cuenta."}
        </p>
      </div>

      {deleteLink ? (
        <div
          role="status"
          className="flex flex-col gap-5 rounded-2xl border border-hoja-dark/20 bg-hoja-dark/5 p-5 sm:p-6 shadow-2xs w-full text-center"
        >
          <div className="flex flex-col items-center gap-1.5 text-center">
            <h2 className="text-base sm:text-lg font-bold text-texto">
              Enlace privado de tu aviso
            </h2>
            <p className="text-xs sm:text-sm text-texto/80 leading-relaxed max-w-sm">
              Encontralo en «Mis avisos» y marcalo como resuelto desde su página. Guardá este enlace: permite resolverlo o borrarlo sin iniciar sesión.
            </p>
          </div>

          <CopyPrivateLinkButton link={deleteLink} />

          <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1 w-full">
            <Link
              href={`/post/${pending?.listingId ?? ""}`}
              className="inline-flex min-h-11 w-full sm:w-auto items-center justify-center rounded-xl border border-borde bg-white px-5 text-xs sm:text-sm font-semibold text-texto shadow-2xs transition hover:bg-neutral-50 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Ver mi aviso publicado
            </Link>
            <form action={consumeToken} className="w-full sm:w-auto">
              <button
                type="submit"
                className="inline-flex min-h-11 w-full sm:w-auto items-center justify-center rounded-xl bg-primary px-5 text-xs sm:text-sm font-semibold text-white shadow-xs transition hover:bg-primary-dark active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                Listo, ya lo copié
              </button>
            </form>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-borde bg-white p-5 sm:p-6 shadow-2xs w-full text-center">
          <h2 className="text-base font-bold text-texto">
            Volvé a tus avisos
          </h2>
          <p className="text-xs sm:text-sm text-texto/80 leading-relaxed max-w-sm">
            El enlace privado ya no se muestra acá. Si publicaste un aviso, encontralo en «Mis avisos» para marcarlo como resuelto. Para borrarlo, necesitás el enlace que guardaste al publicar.
          </p>
          <Link href="/my-listings" className="mt-2 inline-flex min-h-11 items-center justify-center rounded-full bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">Ver mis avisos</Link>
        </div>
      )}

      <div className="flex justify-center w-full">
        <Link
          href="/"
          className="inline-flex items-center justify-center text-xs sm:text-sm font-semibold text-primary-dark hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          ← Volver al inicio
        </Link>
      </div>
    </section>
  );
}
