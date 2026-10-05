import * as Sentry from "@sentry/nextjs";

/**
 * Sentry in the browser.
 *
 * The same restrictive baseline as the server. A report from a visitor's browser
 * must not carry the contact they revealed, the search they typed, or the
 * cookies of the session.
 */
const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

if (dsn) {
  Sentry.init({
    dsn,
    environment: process.env.NEXT_PUBLIC_VERCEL_ENV ?? process.env.NODE_ENV,
    release: process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA,
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: { request: false, response: false },
      httpBodies: [],
      urlQueryParams: false,
    },
    tracesSampleRate: 0.1,
    // Replay would record the screen of someone reading a contact, which is the
    // one thing this project promises never to do. It stays off for good.
    replaysSessionSampleRate: 0,
    replaysOnErrorSampleRate: 0,
    debug: false,
  });
}

/** Closes the span that starts when a link navigation begins. */
export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
