export const TOKEN_COOKIE = "zafe_pending_token";

export type PendingToken = { listingId: string; token: string };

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
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(listingId);

  if (!isUuid || !/^[A-Za-z0-9_-]{43}$/.test(token)) {
    return null;
  }

  return { listingId, token };
}
