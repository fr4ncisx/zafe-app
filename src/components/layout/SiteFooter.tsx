"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { GithubIcon, InstagramIcon } from "@/components/brand/icons";
import { Wordmark } from "@/components/brand/Wordmark";

const GITHUB_URL = "https://github.com/fr4ncisx";
const INSTAGRAM_URL = "https://www.instagram.com/humanosdesantafe";

export function SiteFooter() {
  const pathname = usePathname();

  if (
    (pathname?.startsWith("/post/") && !pathname.includes("/delete")) ||
    pathname === "/map" ||
    pathname === "/publish"
  ) {
    return null;
  }

  return (
    <footer className="mt-auto border-t border-borde bg-white/70">
      <div className="mx-auto flex w-full max-w-md flex-col gap-6 px-4 py-8 text-sm">
        <div className="flex flex-col gap-1">
          <Wordmark size="sm" className="text-texto" />
        </div>

        <nav aria-label="Enlaces del pie">
          <ul className="grid grid-cols-2 gap-x-4 gap-y-2">
            <li>
              <Link href="/" className="text-texto/80 hover:text-primary">
                Inicio
              </Link>
            </li>
            <li>
              <Link href="/?type=LOST" className="text-texto/80 hover:text-primary">
                Perdidos
              </Link>
            </li>
            <li>
              <Link href="/?type=FOUND" className="text-texto/80 hover:text-primary">
                Encontrados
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
              <Link href="/privacy" className="text-texto/80 hover:text-primary">
                Privacidad
              </Link>
            </li>
            <li>
              <Link
                href="/terms"
                className="text-texto/80 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                Términos y condiciones
              </Link>
            </li>
          </ul>
        </nav>

        <div className="flex flex-col gap-3 border-t border-borde pt-4 text-texto/70">
          <p>Hecho en Santa Fe</p>
          <p className="flex flex-col gap-2">
            <a
              href={INSTAGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex w-fit items-center gap-2 font-medium text-texto/80 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <InstagramIcon size={18} />
              humanosdesantafe
            </a>
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex w-fit items-center gap-2 font-medium text-texto/80 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <GithubIcon size={18} />
              fr4ncisx
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
