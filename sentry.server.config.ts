/**
 * Sentry on the server.
 *
 * Loaded by `src/instrumentation.ts` before anything else runs, so an error in a
 * route, a service or a page is reported with its stack.
 *
 * Two rules from the specification are enforced here rather than left to
 * discipline:
 *
 *   1. Nothing identifying leaves the server. Version 11 of the sdk replaced
 *      `sendDefaultPii: false` with `dataCollection`, and its defaults are the
 *      permissive ones, so the baseline has to be spelled out. Each entry below
 *      is here because of a specific secret in this project:
 *
 *        - `httpBodies: []`, because the body of `POST /api/posts` carries the
 *          contact in plain text before it is encrypted.
 *        - `urlQueryParams: false`, because the private token travels in the
 *          query string of `/post/{id}/delete`.
 *        - `httpHeaders`, because `x-delete-token` is a header.
 *        - `databaseQueryData: false`, because bound parameters carry the token
 *          and the contact.
 *        - `cookies`, because the pending token cookie is HttpOnly but readable
 *          by the sdk.
 *
 *   2. Nothing is sent unless a DSN is configured, so a local run and a pull
 *      request produce no traffic at all.
 */
import * as Sentry from "@sentry/nextjs";

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

if (dsn) {
  Sentry.init({
    dsn,
    environment: process.env.VERCEL_ENV ?? process.env.NODE_ENV,
    release: process.env.VERCEL_GIT_COMMIT_SHA,
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: { request: false, response: false },
      httpBodies: [],
      urlQueryParams: false,
      databaseQueryData: false,
      genAI: { inputs: false, outputs: false },
      graphQL: { document: false, variables: false },
    },
    // A tenth of the traffic is enough to see a slow notice without paying for
    // every request of a site this size.
    tracesSampleRate: 0.1,
    debug: false,
  });
}

export const onRequestError = Sentry.captureRequestError;
