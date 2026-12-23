import { NoticeGraphic } from "@/components/brand/NoticeGraphic";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { LifecycleActions } from "@/components/post/LifecycleActions";
import { getPublicListing } from "@/app/post/listing-data";
import { listingIdSchema } from "@/validations/listing";

export const metadata: Metadata = {
  title: "Administrar tu aviso",
  robots: { index: false, follow: false },
};

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/**
 * Reads the private token from the query string, so it renders per request and
 * is never cached.
 */
export const revalidate = 0;

/**
 * Human facing confirmation page reached through the private link.
 *
 * This is the one place where the token may appear in a query string, because
 * the link has to be openable from an email or a message. The page only shows
 * what it controls; the actual calls send the token in a header.
 */
export default async function DeletePage({ params, searchParams }: PageProps) {
  const { id } = await params;
  const { token } = await searchParams;

  const parsedId = listingIdSchema.safeParse(id);

  if (!parsedId.success) {
    notFound();
  }

  const tokenValue = typeof token === "string" ? token : "";

  if (!tokenValue) {
    return (
      <section className="flex flex-col gap-4 py-6">
        <h1 className="text-3xl font-semibold tracking-tight text-foreground">
          Falta el enlace privado
        </h1>
        <p className="max-w-xl text-foreground/80">
          Si publicaste con tu cuenta, podés encontrar el aviso en Mis avisos.
          Si publicaste sin entrar a tu cuenta, necesitás el enlace privado para
          marcarlo como resuelto o borrarlo.
        </p>
        <Link
          href="/my-listings"
          className="w-fit font-medium text-primary hover:underline"
        >
          Ir a Mis avisos
        </Link>
        <Link href="/" className="font-medium text-primary hover:underline">
          Volver al inicio
        </Link>
      </section>
    );
  }

  const listing = await getPublicListing(parsedId.data, { includeResolved: true });

  if (!listing) {
    return (
      <section className="flex flex-col gap-4 py-6">
        <h1 className="text-3xl font-semibold tracking-tight text-foreground">
          Este aviso ya no existe
        </h1>
        <p className="max-w-xl text-foreground/80">
          Puede que ya lo hayas borrado, o que el enlace sea de otro aviso.
        </p>
        <Link href="/" className="font-medium text-primary hover:underline">
          Volver al inicio
        </Link>
      </section>
    );
  }

  return (
    <section className="mx-auto flex w-full max-w-md flex-col items-center gap-5 py-6 text-center">
      <div className="flex flex-col items-center gap-2.5">
        <NoticeGraphic className="size-24" />
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Tu aviso: {listing.title}
        </h1>
        <p className="max-w-sm text-sm leading-relaxed text-foreground/80 sm:text-base">
          Con este enlace podés resolver o borrar el aviso sin cuenta. Marcarlo como resuelto lo saca de los listados pero deja el enlace funcionando; borrarlo lo elimina por completo.
        </p>
      </div>

      <div className="flex w-full flex-col gap-3 rounded-card border border-border bg-white p-5 shadow-card">
        {listing.status === "ACTIVE" ? (
          <LifecycleActions
            listingId={listing.id}
            token={tokenValue}
            action="resolve"
            type={listing.type}
          />
        ) : (
          <p className="text-sm text-foreground/80">
            Este aviso ya está marcado como resuelto.
          </p>
        )}

        <LifecycleActions
          listingId={listing.id}
          token={tokenValue}
          action="delete"
        />
      </div>

      <Link
        href={`/post/${listing.id}`}
        className="inline-flex min-h-11 items-center font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        Volver al aviso
      </Link>
    </section>
  );
}
