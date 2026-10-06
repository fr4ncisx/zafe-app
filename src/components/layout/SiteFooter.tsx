import Link from "next/link";

import { InstagramIcon } from "@/components/brand/icons";
import { Wordmark } from "@/components/brand/Wordmark";

const INSTAGRAM_URL = "https://www.instagram.com/humanosdesantafe";

/**
 * Footer with the brand, the routes that are not in the bottom bar, the
 * Instagram account and the legal pages.
 *
 * "Humanos es gestión" is the studio behind the site. It is text, not a link:
 * there is no site of theirs to point at, and a link to nowhere is worse than
 * plain text.
 */
export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-borde bg-white/70">
      <div className="mx-auto flex w-full max-w-md flex-col gap-6 px-4 py-8 text-sm">
        <div className="flex flex-col gap-1">
          <Wordmark size="sm" lockup className="text-texto" />
          <p className="text-texto/70">Perdidos y encontrados en Santa Fe, Argentina.</p>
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

        <a
          href={INSTAGRAM_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex w-fit items-center gap-2 rounded-md font-medium text-texto/80 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <InstagramIcon size={18} />
          humanosdesantafe
        </a>

        <div className="flex flex-col gap-1 border-t border-borde pt-4 text-texto/60">
          <p>Humanos es gestión</p>
          <p>© 2026 Ojete</p>
        </div>
      </div>
    </footer>
  );
}