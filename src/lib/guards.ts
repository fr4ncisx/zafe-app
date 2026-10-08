import "server-only";

import { problemResponse } from "@/lib/problem";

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

/**
 * The answer for a route that needs an account.
 *
 * One function so both gated routes say the same thing and cannot drift. The
 * detail tells the visitor what to do rather than naming the mechanism: nobody
 * needs to be told that a session cookie was missing.
 *
 * Called *inside* the rate limited block, not before it. The limiter is the
 * shield against a flood and it costs one Redis round trip; the session check
 * costs a round trip to Supabase, so it is the expensive one and it should not run
 * for requests that were going to be refused anyway.
 */
export function unauthorized(): Response {
  return problemResponse({
    status: 401,
    title: "Necesitás entrar a tu cuenta",
    detail: "Iniciá sesión y volvé a intentar.",
  });
}

/** Convenience: the ip-scoped key for a request. */
export function ipIdentifier(
  request: Request,
  name: "post" | "presign" | "geocode" | "authOtp" | "listListings",
): string {
  const ip = getClientIp(request.headers);

  if (name === "post") {
    return rateLimitKey.post(ip);
  }
  if (name === "presign") {
    return rateLimitKey.presign(ip);
  }
  if (name === "geocode") {
    return rateLimitKey.geocode(ip);
  }
  if (name === "listListings") {
    return rateLimitKey.listListings(ip);
  }
  return rateLimitKey.authOtp(ip);
}
