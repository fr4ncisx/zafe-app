/**
 * Short lived cookie that carries the private token from `POST /api/posts` to
 * the success page.
 *
 * Why a cookie and not the response body or session storage:
 *
 * 1. HttpOnly, so client JavaScript can never read the token.
 * 2. Survives a refresh and a closed tab, which session storage does not.
 * 3. Scoped to `/published` with a ten minute lifetime, so it is not attached
 *    to the rest of the browsing.
 * 4. Never cached: the success page renders dynamically.
 */

export const TOKEN_COOKIE = "ojete_pending_token";

/**
 * Scope of the pending token cookie. Scoping it to the success page keeps it
 * off every other request the visitor makes, and it has to be repeated when the
 * cookie is cleared or the browser ignores the deletion.
 */
export const TOKEN_COOKIE_PATH = "/published";

const MAX_AGE_SECONDS = 600;

export type PendingToken = { listingId: string; token: string };

export function serializeTokenCookie(listingId: string, token: string): string {
  const parts = [
    `${TOKEN_COOKIE}=${encodeURIComponent(`${listingId}:${token}`)}`,
    `Path=${TOKEN_COOKIE_PATH}`,
    `Max-Age=${MAX_AGE_SECONDS}`,
    "HttpOnly",
    "SameSite=Lax",
  ];

  if (process.env.NODE_ENV === "production") {
    parts.push("Secure");
  }

  return parts.join("; ");
}

/** Parses the cookie value. Returns null when it is absent or malformed. */
export function parsePendingToken(value: string | undefined): PendingToken | null {
  if (!value) {
    return null;
  }

  let decoded: string;

  try {
    decoded = decodeURIComponent(value);
  } catch {
    return null;
  }

  const separator = decoded.indexOf(":");

  if (separator <= 0) {
    return null;
  }

  const listingId = decoded.slice(0, separator);
  const token = decoded.slice(separator + 1);

  const isUuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      listingId,
    );

  if (!isUuid || !/^[A-Za-z0-9_-]{43}$/.test(token)) {
    return null;
  }

  return { listingId, token };
}

/** `Set-Cookie` value that clears the pending token. */
export function clearTokenCookie(): string {
  return `${TOKEN_COOKIE}=; Path=${TOKEN_COOKIE_PATH}; Max-Age=0; HttpOnly; SameSite=Lax`;
}
