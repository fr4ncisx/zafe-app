import Link from "next/link";

import { Wordmark } from "@/components/brand/Wordmark";

const GITHUB_URL = "https://github.com/fr4ncisx/ojeteapp-v2";

/**
 * Footer with the brand, the routes that are not in the tabs, and the legal page.
 *
 * "Made in Santa Fe" is where it was made and it stays plain text: a tagline that
 * repeats the name of the site next to the name of the site says nothing. The
 * handle points at the person who built it, because a site that asks strangers to
 * trust it with their phone number should say who is behind it.
 */
export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-borde bg-white/70">
      <div className="mx-auto flex w-full max-w-md flex-col gap-6 px-4 py-8 text-sm">
        <div className="flex flex-col gap-1">
          <Wordmark size="sm" lockup className="text-texto" />
        </div>

        <nav aria-label="Enlaces del pie">
          <ul className="grid grid-cols-2 gap-x-4 gap-y-2">
            <li>
              <Link href="/" className="text-texto/80 hover:text-primary">
                Inicio
              </Link>
            </li>
            <li>
              <Link href="/publish" className="text-texto/80 hover:text-primary">
                Publicar
              </Link>
            </li>
            <li>
              <Link href="/map" className="text-texto/80 hover:text-primary">
                Mapa
              </Link>
            </li>
            <li>
              <Link href="/privacidad" className="text-texto/80 hover:text-primary">
                Privacidad
              </Link>
            </li>
          </ul>
        </nav>

        <div className="flex flex-col gap-1 border-t border-borde pt-4 text-texto/60">
          <p>Made in Santa Fe</p>
          <p>
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-texto/80 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              @fr4ncisx
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}