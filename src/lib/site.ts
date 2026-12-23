/**
 * Values that are safe on the client. Nothing here is secret: everything is
 * either a public name or a URL the browser already knows.
 */

export const siteName = "Zafé";

export const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const siteDescription =
  "Publicá y buscá objetos y mascotas perdidas o encontradas en Santa Fe. Con una cuenta sin contraseña y tus datos de contacto protegidos.";

export function isIndexingAllowed(): boolean {
  const appEnv = process.env.APP_ENV ?? process.env.NEXT_PUBLIC_APP_ENV;
  return appEnv !== "staging";
}

export function defaultPageRobots(): { index: boolean; follow: boolean } {
  const allowed = isIndexingAllowed();
  return { index: allowed, follow: allowed };
}

/** Absolute URL for canonical tags, Open Graph, and share links. */
export function absoluteUrl(path = "/"): string {
  return new URL(path, siteUrl).toString();
}

/**
 * The Open Graph block for a page that declares its own title.
 *
 * Next.js merges page metadata over the layout's field by field, and a page that
 * declares `openGraph.title` ends up without the `type` the layout set. So a page
 * that says anything about itself says all of it here, and the site name and the
 * locale come along instead of being left to the merge to remember.
 */
export function pageOpenGraph(input: {
  title: string;
  description: string;
  url: string;
}) {
  return {
    type: "website" as const,
    siteName,
    locale: "es_AR",
    ...input,
  };
}