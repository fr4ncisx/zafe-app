import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";

type ImagePattern = {
  protocol: "http" | "https";
  hostname: string;
  port?: string;
  pathname: string;
};

const imagePatterns: ImagePattern[] = [];

/**
 * Photo CDN host is read from the environment so the image optimizer and the
 * policy in `src/lib/csp.ts` can never drift apart. A missing value means no
 * remote photo is allowed yet, which is the safe default for a fresh install.
 */
const photoBaseUrl = process.env.OBJECT_STORAGE_PUBLIC_BASE_URL;
let photoIsPrivate = false;

if (photoBaseUrl) {
  try {
    const url = new URL(photoBaseUrl);

    photoIsPrivate = isPrivateHost(url.hostname);

    imagePatterns.push({
      protocol: url.protocol.replace(":", "") as "http" | "https",
      hostname: url.hostname,
      ...(url.port ? { port: url.port } : {}),
      pathname: "/**",
    });
  } catch {
    throw new Error(
      "OBJECT_STORAGE_PUBLIC_BASE_URL is not a valid URL. Fix it in the environment file.",
    );
  }
}

// Legacy seeded photos remain supported while existing local data is repaired.
imagePatterns.push({
  protocol: "https",
  hostname: "images.unsplash.com",
  pathname: "/**",
});

/** Loopback and local names, which is what the local object storage uses. */
function isPrivateHost(hostname: string): boolean {
  return (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "::1" ||
    hostname === "0.0.0.0" ||
    hostname.endsWith(".local")
  );
}

const securityHeaders = [
  // The Content Security Policy needs a nonce per request and therefore lives in
  // `src/proxy.ts`. Setting it here as well would send two policies, and the
  // browser applies the strictest of them, which is the one that breaks the page.
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(self), payment=(), usb=()",
  },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  experimental: {
    // Integrity hashes on every bundle, on top of the nonce based policy.
    sri: { algorithm: "sha256" },
  },
  images: {
    remotePatterns: imagePatterns,
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 3600,
    /**
     * The optimizer refuses to fetch an image from a private address, because it
     * would turn the site into a proxy for whatever the server can reach. Local
     * development stores photos in local RustFS on 127.0.0.1, so the switch is
     * available there and only there: it needs both a private photo host and an
     * explicit flag, and in production the host is the configured public storage URL.
     */
    dangerouslyAllowLocalIP:
      photoIsPrivate && process.env.ALLOW_PRIVATE_PHOTO_HOST === "1",
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
    ];
  },
  /**
   * `/posts/lost` used to be its own page and is now the landing route. The
   * redirect is permanent, and it lives here rather than in a route handler
   * because only the config can answer 308: a `redirect()` in a page is a 307,
   * which tells a browser or a crawler the move is temporary and keeps looking.
   */
  async rewrites() {
    const apiInternalUrl = (process.env.API_INTERNAL_URL ?? "http://127.0.0.1:4000")
      .trim()
      .replace(/\/+$/, "");
    return {
      beforeFiles: [
        {
          source: "/api/:path*",
          destination: `${apiInternalUrl}/api/:path*`,
        },
        {
          source: "/auth/callback",
          destination: `${apiInternalUrl}/api/auth/callback`,
        },
      ],
    };
  },
  async redirects() {
    return [
      {
        source: "/posts/lost",
        destination: "/",
        permanent: true,
      },
      {
        source: "/posts/found",
        destination: "/?type=FOUND",
        permanent: true,
      },
      {
        source: "/mis-avisos",
        destination: "/my-listings",
        permanent: true,
      },
      {
        source: "/privacidad",
        destination: "/privacy",
        permanent: true,
      },
    ];
  },
};

const sentryDsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

/**
 * Sentry reads the environment for these, and they are build time values, so
 * they have to be declared here.
 */
if (sentryDsn) {
  process.env.NEXT_PUBLIC_APP_ENV =
    process.env.NEXT_PUBLIC_APP_ENV ?? process.env.APP_ENV;
  process.env.NEXT_PUBLIC_APP_RELEASE =
    process.env.NEXT_PUBLIC_APP_RELEASE ?? process.env.APP_RELEASE;
}

export default withSentryConfig(nextConfig, {
  // The upload of source maps only happens when there is a project to send them
  // to, so a local build does not need a token.
  silent: !process.env.SENTRY_AUTH_TOKEN,
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
});
