"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import {
  FoundIcon,
  HomeIcon,
  PinIcon,
  PlusIcon,
} from "@/components/brand/icons";

/**
 * The three destinations of the site.
 *
 * Perdidos and Encontrados are the two tabs, and the landing route is the lost
 * one, so there is no separate "Inicio": a tab that showed everything would be a
 * fourth state between the two, and half of every result.
 */
const TABS = [
  { href: "/", label: "Perdidos", Icon: HomeIcon },
  { href: "/posts/found", label: "Encontrados", Icon: FoundIcon },
  { href: "/map", label: "Mapa", Icon: PinIcon },
] as const;

/** The landing route is a prefix of everything, so it needs an exact match. */
function isCurrent(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

/**
 * Where the floating publish button may appear.
 *
 * It sits above the bar on the right, so it covers whatever sits in the bottom
 * right corner of the page. That is fine while browsing a list, where the
 * corner holds the last card and the body already reserves the room. It is not
 * fine where the corner is interactive: the map on the publish form is a tap
 * target, the detail page has the contact button there, and the map page is a
 * full screen surface. So it only appears where publishing is a discovery
 * action, and every other page keeps its own.
 */
function showsPublishButton(pathname: string) {
  return pathname === "/" || pathname.startsWith("/posts/");
}

/**
 * Bottom navigation plus the publish button.
 *
 * The bar is the main navigation, so it keeps the accessible name the rest of
 * the suite looks for, and the publish button lives inside it: it is a
 * destination, and a button floating over the page would be outside the
 * landmark that describes where you can go.
 *
 * Fixed to the viewport, which is why the body carries bottom padding in the
 * root layout.
 */
export function BottomNav() {
  const pathname = usePathname();
  const showPublish = showsPublishButton(pathname);

  return (
    <nav
      aria-label="Navegación principal"
      className="fixed inset-x-0 bottom-0 z-50"
    >
      <div className="relative mx-auto w-full max-w-md px-2">
        {showPublish ? (
          <Link
            href="/publish"
            className="absolute -top-12 right-2 inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-primary/40 transition-transform duration-150 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <PlusIcon size={18} />
            Publicar aviso
          </Link>
        ) : null}

        <ul className="flex items-stretch justify-between gap-1 border-t border-borde bg-fondo/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
          {TABS.map(({ href, label, Icon }) => {
            const current = isCurrent(pathname, href);

            return (
              <li key={href} className="flex-1">
                <Link
                  href={href}
                  aria-current={current ? "page" : undefined}
                  className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-t-lg px-1 py-1.5 text-[11px] transition-colors ${
                    current
                      ? "font-semibold text-primary"
                      : "font-medium text-texto/70 hover:text-texto"
                  }`}
                >
                  <Icon size={22} />
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}