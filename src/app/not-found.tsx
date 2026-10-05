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
        <h1 className="text-3xl font-semibold tracking-tight text-texto">
          No encontramos esta página
        </h1>
        <p className="max-w-2xl text-lg text-texto/80">
          Puede que el aviso se haya borrado, que la dirección esté mal escrita o que
          la página ya no exista.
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
          placeholder="Buscar por nombre, objeto o mascota"
          className="w-full rounded-md border border-borde bg-white px-4 py-2 text-texto placeholder:text-texto/50"
        />
        <button
          type="submit"
          className="shrink-0 rounded-md bg-primary px-4 py-2 font-medium text-white transition-colors hover:bg-primary-dark"
        >
          Buscar
        </button>
      </form>

      <nav aria-label="Páginas sugeridas">
        <ul className="flex flex-wrap items-center gap-4 text-sm">
          <li>
            <Link href="/" className="font-medium text-primary hover:underline">
              Avisos de cosas perdidas
            </Link>
          </li>
          <li>
            <Link href="/posts/found" className="font-medium text-primary hover:underline">
              Avisos de cosas encontradas
            </Link>
          </li>
          <li>
            <Link href="/publish" className="font-medium text-primary hover:underline">
              Publicar un aviso
            </Link>
          </li>
        </ul>
      </nav>
    </section>
  );
}
