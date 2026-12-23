import { KeyRound } from "lucide-react";
import { NoticeGraphic } from "@/components/brand/NoticeGraphic";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { Suspense } from "react";

import { PrivateLinkModal } from "@/app/published/PrivateLinkModal";
import { PublishedSkeleton } from "@/components/listings/ListingSkeleton";
import { absoluteUrl } from "@/lib/site";
import { TOKEN_COOKIE, parsePendingToken } from "@/lib/token-cookie";

export const metadata: Metadata = {
  title: "Avisos y enlace privado",
  robots: { index: false, follow: false },
};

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
    <section className="mx-auto flex w-full max-w-md flex-col items-center gap-6 px-4 py-6 text-center">
      <div className="flex flex-col items-center gap-2 text-center">
        {pending ? (
          <NoticeGraphic className="size-24" />
        ) : (
          <div className="mb-1 flex size-14 items-center justify-center rounded-full bg-found-soft text-primary">
            <KeyRound className="size-7" aria-hidden="true" />
          </div>
        )}
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          {pending ? "Tu aviso ya está publicado" : "Encontrá tus avisos"}
        </h1>
        <p className="max-w-sm text-sm text-foreground/80 sm:text-base">
          {pending
            ? "Ya podés encontrarlo en el listado y en el mapa."
            : "Volvé a lo que publicaste desde tu cuenta."}
        </p>
      </div>

      {deleteLink && pending ? (
        <PrivateLinkModal link={deleteLink} listingId={pending.listingId} />
      ) : (
        <div className="flex w-full flex-col items-center gap-2 rounded-card border border-border bg-white p-5 text-center shadow-card sm:p-6">
          <h2 className="text-base font-bold text-foreground">
            Volvé a tus avisos
          </h2>
          <p className="max-w-sm text-xs leading-relaxed text-foreground/80 sm:text-sm">
            El enlace privado ya no se muestra acá. Si publicaste un aviso, encontralo en «Mis avisos» para resolverlo o borrarlo.
          </p>
          <Link
            href="/my-listings"
            className="mt-2 inline-flex min-h-11 items-center justify-center rounded-full bg-primary px-5 text-sm font-semibold text-white transition-colors hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Ver mis avisos
          </Link>
        </div>
      )}

      <div className="flex w-full justify-center">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center justify-center text-xs font-semibold text-primary-dark hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:text-sm"
        >
          ← Volver al inicio
        </Link>
      </div>
    </section>
  );
}
