import { createHash } from "node:crypto";

import { checkBlacklistedRequest, unauthorized, withRateLimit } from "@/lib/guards";
import { getClientIp, rateLimitKey } from "@/lib/rate-limit";
import { badRequest, notFound, tooManyRequests } from "@/lib/problem";
import { readSession } from "@/lib/supabase/server";
import { revealContact } from "@/services/listing-lifecycle";
import { listingIdSchema } from "@/validations/listing";

type RouteContext = { params: Promise<{ id: string }> };

/**
 * Truncated hash of an IP address, for counting distinct viewers in the logs
 * without storing the address itself. Not reversible and not stable across
 * listings on purpose.
 */
function fingerprint(value: string): string {
  return createHash("sha256").update(`zafe:${value}`).digest("hex").slice(0, 12);
}

export async function POST(request: Request, context: RouteContext) {
  const blacklisted = await checkBlacklistedRequest(request);
  if (blacklisted) {
    return blacklisted;
  }

  const { id } = await context.params;

  const parsedId = listingIdSchema.safeParse(id);

  if (!parsedId.success) {
    return badRequest("Identificador inválido.");
  }

  const listingId = parsedId.data;
  const ip = getClientIp(request.headers);

  // Two independent limits. The per IP one stops one visitor from draining
  // many listings; the per listing one stops a group from draining one listing.
  const byListing = await withRateLimit(
    request,
    "contactByListing",
    rateLimitKey.contactByListing(listingId),
    async () => Response.json({ ok: true }),
  );

  if (byListing.status === 429) {
    return byListing;
  }

  const byIp = await withRateLimit(
    request,
    "contactByIp",
    rateLimitKey.contactByIp(ip),
    async () => Response.json({ ok: true }),
  );

  if (byIp.status === 429) {
    return tooManyRequests(
      "Pediste demasiados contactos en poco tiempo. Probá en un rato.",
      3600,
    );
  }

  // Revealing a contact needs an account, and it is checked after both limits on
  // purpose: see `unauthorized` in src/lib/guards.ts. Before this line nothing
  // personal has been read and no contact has been touched.
  const session = await readSession();

  if (!session) {
    return unauthorized();
  }

  const result = await revealContact(listingId);

  if (!result.ok) {
    if (result.reason === "corrupted") {
      return Response.json(
        { error: "No pudimos descifrar el contacto de este aviso." },
        { status: 422 },
      );
    }
    return notFound("Este aviso no existe.");
  }

  // No personal data in the logs: the listing id and a fingerprint, never the
  // address and never the contact value.
  console.info("contact.revealed", {
    listingId,
    viewer: fingerprint(ip),
    remainingByListing: byListing.headers.get("x-ratelimit-remaining"),
    remainingByIp: byIp.headers.get("x-ratelimit-remaining"),
  });

  return Response.json(
    { contact: result.contact, contactKind: result.contactKind },
    // Contact data must never sit in a shared cache.
    { headers: { "cache-control": "no-store, private" } },
  );
}
