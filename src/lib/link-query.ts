/**
 * Builds an href for the current filters, changing only what is passed.
 *
 * Lives on its own, outside the view components, because both a server component
 * and a client component need it: importing it from a view module would drag that
 * module's whole graph, and anything a client component pulls in has to survive
 * being bundled for the browser.
 *
 * The default is never written: a page of one is `""`, and an ordering or a limit
 * that matches the default is left out. That is what keeps the commonest link on
 * the site short.
 */
export function buildPageHref(
  basePath: string,
  query: Record<string, string | number | undefined>,
  overrides: Record<string, string | number | undefined>,
): string {
  const params = new URLSearchParams();

  for (const [key, value] of Object.entries({ ...query, ...overrides })) {
    if (value === undefined || value === "" || value === 1) {
      continue;
    }

    params.set(key, String(value));
  }

  const search = params.toString();

  return search ? `${basePath}?${search}` : basePath;
}