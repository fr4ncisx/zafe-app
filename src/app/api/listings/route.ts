import { connection } from "next/server";

import { ipIdentifier, withRateLimit } from "@/lib/guards";
import { runListingQuery } from "@/services/listing-queries";
import { listingQuerySchema } from "@/validations/listing-query";

/**
 * Public listing search API.
 *
 * Used by the carousel and the search page. Rate limited to prevent abuse.
 * Returns only the public select (no contact, no token).
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);

  const query = listingQuerySchema.parse({
    q: searchParams.get("q") ?? undefined,
    type: searchParams.get("type") ?? undefined,
    category: searchParams.get("category") ?? undefined,
    tags: searchParams.getAll("tags"),
    kind: searchParams.get("kind") ?? undefined,
    from: searchParams.get("from") ?? undefined,
    to: searchParams.get("to") ?? undefined,
    page: searchParams.get("page") ? Number(searchParams.get("page")) : 1,
    limit: searchParams.get("limit") ? Number(searchParams.get("limit")) : 20,
    order: searchParams.get("order") ?? "recent",
    includeResolved: searchParams.get("includeResolved") === "true",
  });

  return withRateLimit(
    request,
    "listListings",
    ipIdentifier(request, "listListings"),
    async () => {
      // Rendered per request so the scripts carry the nonce from the policy.
      await connection();

      const page = await runListingQuery(query);

      return Response.json(page, {
        headers: {
          "cache-control": "public, max-age=60, stale-while-revalidate=300",
        },
      });
    },
  );
}