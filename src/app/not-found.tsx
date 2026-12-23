import Link from "next/link";

/**
 * Rendered per request. The Content Security Policy hands out a nonce that
 * Next.js copies onto the scripts it emits, and a prerendered copy of this page
 * would carry scripts without a nonce, which the browser refuses to run.
 */
export const dynamic = "force-dynamic";

export default function NotFound() {
  return (
    <section className="flex flex-col gap-6 py-6">
      <div className="flex flex-col gap-3">
        <p className="text-sm font-medium uppercase tracking-wide text-primary">
          Error 404
        </p>
        <h1 className="text-3xl font-semibold tracking-tight text-foreground">
          No encontramos esta página
        </h1>
        <p className="max-w-2xl text-lg text-foreground/80">
          Revisá el enlace o buscá el aviso que necesitás.
        </p>
      </div>

      <form action="/" role="search" className="flex max-w-xl gap-2">
        <label htmlFor="not-found-search" className="sr-only">
          Buscar avisos
        </label>
        <input
          id="not-found-search"
          name="q"
          type="search"
          placeholder="Buscar objeto, mascota o zona"
          className="min-h-11 w-full rounded-xl border border-border-control bg-white px-3.5 py-2.5 text-sm text-foreground placeholder:text-foreground/80"
        />
        <button
          type="submit"
          className="min-h-11 shrink-0 rounded-xl bg-primary px-5 py-2.5 font-medium text-white transition-colors hover:bg-primary-dark"
        >
          Buscar
        </button>
      </form>

      <nav aria-label="Páginas sugeridas">
        <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          <li>
            <Link href="/" className="inline-flex min-h-11 items-center font-medium text-primary hover:underline">
              Avisos de cosas perdidas
            </Link>
          </li>
          <li>
            <Link href="/?type=FOUND" className="inline-flex min-h-11 items-center font-medium text-primary hover:underline">
              Avisos de cosas encontradas
            </Link>
          </li>
          <li>
            <Link href="/publish" className="inline-flex min-h-11 items-center font-medium text-primary hover:underline">
              Publicar un aviso
            </Link>
          </li>
        </ul>
      </nav>
    </section>
  );
}
