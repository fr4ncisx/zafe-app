import { NextResponse, type NextRequest } from "next/server";

import { buildCsp, createNonce } from "@/lib/csp";

/**
 * Per request Content Security Policy.
 *
 * The nonce goes on the request headers, where Next.js reads it while rendering
 * and copies it onto every script and style it emits, and on the response
 * headers, where the browser enforces it. Both halves are required: a nonce in
 * only one of them either blocks the page or protects nothing.
 *
 * Static assets and prefetches are skipped. They carry no markup of their own,
 * and a prefetch response would burn a nonce that the real navigation never
 * receives.
 */
export function proxy(request: NextRequest) {
  const nonce = createNonce();
  const policy = buildCsp(nonce);

  const requestHeaders = new Headers(request.headers);

  requestHeaders.set("Content-Security-Policy", policy);

  const response = NextResponse.next({
    request: { headers: requestHeaders },
  });

  response.headers.set("Content-Security-Policy", policy);

  if ((process.env.APP_ENV ?? process.env.NEXT_PUBLIC_APP_ENV) === "staging") {
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }

  return response;
}

export const config = {
  matcher: [
    {
      source: "/((?!api|_next/static|_next/image|icon.svg|robots.txt|sitemap.xml).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
