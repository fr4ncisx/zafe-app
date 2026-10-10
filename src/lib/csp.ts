/**
 * Content Security Policy.
 *
 * The policy needs a nonce that changes on every request, so it cannot live in
 * `next.config.ts`: a static header would either block the framework scripts or
 * hand out a nonce an attacker could read from the repository. `src/proxy.ts`
 * builds it per request and Next.js copies the nonce onto every script and style
 * it renders.
 *
 * This module holds the policy itself so the proxy, the tests and the
 * documentation cannot drift apart.
 */

const isDev = process.env.NODE_ENV !== "production";

function photoOrigin(): string[] {
  const origins = new Set<string>();

  const base = process.env.OBJECT_STORAGE_PUBLIC_BASE_URL;
  if (base) {
    try {
      origins.add(new URL(base).origin);
    } catch {}
  }

  const endpoint = process.env.OBJECT_STORAGE_ENDPOINT;
  if (endpoint) {
    try {
      origins.add(new URL(endpoint).origin);
    } catch {}
  }

  if (isDev) {
    origins.add("http://127.0.0.1:4568");
    origins.add("http://localhost:4568");
  }

  return [...origins];
}

function sentryOrigins(): string[] {
  return process.env.NEXT_PUBLIC_SENTRY_DSN ? ["https://*.ingest.sentry.io"] : [];
}

function supabaseOrigin(): string[] {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!url) return [];
  try {
    return [new URL(url).origin];
  } catch {
    return [];
  }
}

/**
 * Builds the policy for one request.
 *
 * `script-src` uses a nonce plus `strict-dynamic`: in a browser that
 * understands CSP3 the `'self'` source is then ignored, which means only the
 * scripts Next.js emitted for this exact response can run. React needs
 * `unsafe-inline` for the `style` attribute, and that is the one relaxation.
 */
export function buildCsp(nonce: string): string {
  const directives = [
    "default-src 'self'",
    [
      "script-src 'self'",
      `'nonce-${nonce}'`,
      "'strict-dynamic'",
      // React evaluates code to rebuild server stacks in development.
      ...(isDev ? ["'unsafe-eval'"] : []),
    ].join(" "),
    "style-src 'self' 'unsafe-inline'",
    [
      "img-src 'self' data: blob:",
      ...photoOrigin(),
      "https://*.basemaps.cartocdn.com",
      "https://tile.openstreetmap.org",
      "https://server.arcgisonline.com",
      ...(isDev ? ["https://images.unsplash.com"] : []),
    ].join(" "),
    "font-src 'self'",
    [
      // The browser uploads the photo straight to the object storage with the
      // presigned url, so the photo host has to be reachable from the page.
      "connect-src 'self'",
      ...photoOrigin(),
      ...supabaseOrigin(),
      ...(isDev ? ["ws:", "wss:"] : []),
      ...sentryOrigins(),
    ].join(" "),
    "frame-src 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(isDev ? [] : ["upgrade-insecure-requests"]),
  ];

  return `${directives.join("; ")};`;
}

/**
 * A fresh nonce. It only has to be unpredictable and unique, so a uuid without
 * its dashes is enough and avoids Buffer, which the proxy runtime may not have.
 */
export function createNonce(): string {
  return crypto.randomUUID().replace(/-/g, "");
}
