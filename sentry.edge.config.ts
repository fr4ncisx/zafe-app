/**
 * Sentry in the edge runtime, which is where the proxy runs.
 *
 * The proxy builds the Content Security Policy, so an error there would leave
 * the site without a policy. It deserves the same visibility as the rest, with
 * the same restrictive data collection.
 */
import * as Sentry from "@sentry/nextjs";

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

if (dsn) {
  Sentry.init({
    dsn,
    environment: process.env.VERCEL_ENV ?? process.env.NODE_ENV,
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: { request: false, response: false },
      httpBodies: [],
      urlQueryParams: false,
    },
    tracesSampleRate: 0.1,
    debug: false,
  });
}
