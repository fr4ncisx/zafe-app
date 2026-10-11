import { createHmac, timingSafeEqual } from "node:crypto";

import { revalidateTag } from "next/cache";

import { env } from "@/lib/env";
import { LISTINGS_TAG } from "@/services/listing-queries";

const CACHE_TOKEN_PURPOSE = "zafe:local-listing-cache-invalidation:v1";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function expectedToken(): Buffer {
  return createHmac("sha256", Buffer.from(env.TOKEN_SECRET, "base64"))
    .update(CACHE_TOKEN_PURPOSE)
    .digest();
}

export async function POST(request: Request): Promise<Response> {
  if (env.NODE_ENV !== "development") {
    return new Response(null, { status: 404 });
  }

  const authorization = request.headers.get("authorization") ?? "";
  const candidate = Buffer.from(authorization.replace(/^Bearer /, ""), "base64url");
  const expected = expectedToken();

  if (candidate.length !== expected.length || !timingSafeEqual(candidate, expected)) {
    return new Response(null, {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    });
  }

  revalidateTag(LISTINGS_TAG, { expire: 0 });
  return new Response(null, {
    status: 204,
    headers: { "Cache-Control": "no-store" },
  });
}
