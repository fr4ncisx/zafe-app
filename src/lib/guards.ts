import "server-only";

import {
  enforce,
  getClientIp,
  rateLimitHeaders,
  rateLimitKey,
  type RateLimiterName,
} from "@/lib/rate-limit";
import { tooManyRequests } from "@/lib/problem";

/**
 * Applies a rate limit and, when the caller passes, runs the handler.
 *
 * Availability decision: if the shared counter cannot be reached, the limiter
 * itself degrades to a per instance window instead of rejecting the request.
 * Losing publishing because Redis blinked is worse than a briefly weaker
 * limit, so `enforce` never throws. The `degraded` flag travels with the
 * result so the outage is visible in logs and Sentry.
 */
export async function withRateLimit(
  request: Request,
  name: RateLimiterName,
  identifier: string,
  handler: () => Promise<Response>,
): Promise<Response> {
  const result = await enforce(name, identifier);

  if (!result.ok) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((result.reset - Date.now()) / 1000),
    );

    return tooManyRequests(
      "Demasiados intentos desde esta conexión. Probá de nuevo más tarde.",
      retryAfterSeconds,
    );
  }

  const response = await handler();

  for (const [header, value] of Object.entries(rateLimitHeaders(result))) {
    response.headers.set(header, value);
  }

  return response;
}

/** Convenience: the ip-scoped key for a request. */
export function ipIdentifier(
  request: Request,
  name: "post" | "presign" | "geocode",
): string {
  const ip = getClientIp(request.headers);

  return name === "post"
    ? rateLimitKey.post(ip)
    : name === "presign"
      ? rateLimitKey.presign(ip)
      : rateLimitKey.geocode(ip);
}
