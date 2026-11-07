import { revalidateTag } from "next/cache";

import {
  checkBlacklistedRequest,
  ipIdentifier,
  unauthorized,
  withRateLimit,
} from "@/lib/guards";
import { badRequest, fieldErrors, problemResponse } from "@/lib/problem";
import { verifyPublicationPhoto } from "@/services/photo-review";
import { serializeTokenCookie } from "@/lib/token-cookie";
import { readSession } from "@/lib/auth";
import { listListings } from "@/services/listing-queries";
import { createListing } from "@/services/listings";
import { LISTINGS_TAG } from "@/services/listing-queries";
import { createListingSchema } from "@/validations/listing";
import { listingQuerySchema } from "@/validations/listing-query";

const REJECTION_MESSAGES: Record<string, string> = {
  missing: "La foto no llegó a subirse. Volvé a intentarlo.",
  "too-large": "La foto supera el máximo de 5 MB.",
  "too-small": "El archivo está vacío o incompleto.",
  "type-mismatch": "El tipo de foto no coincide con el archivo.",
  "not-an-image": "Ese archivo no es una imagen válida.",
  unreadable: "No pudimos procesar la foto. Probá con otra imagen.",
  unreviewed: "La revisión de la foto venció o no es válida. Volvé a seleccionar la foto para revisarla.",
  nsfw: "La foto contiene contenido explícito o inapropiado no permitido.",
};

/**
 * Public listing feed. Contact details are never part of the response, and the
 * page size is capped so the endpoint cannot be used to dump the table.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);

  const raw: Record<string, string> = {};

  for (const key of [
    "page",
    "limit",
    "type",
    "category",
    "tags",
    "kind",
    "q",
    "from",
    "to",
    "order",
    "includeResolved",
  ]) {
    const value = searchParams.get(key);

    if (value !== null) {
      raw[key] = value;
    }
  }

  const parsed = listingQuerySchema.safeParse(raw);

  if (!parsed.success) {
    return badRequest(
      "Revisá los filtros de la búsqueda.",
      fieldErrors(parsed.error.issues),
    );
  }

  const result = await listListings(parsed.data);

  return Response.json(result, {
    headers: {
      "cache-control": "public, max-age=60, stale-while-revalidate=300",
    },
  });
}

export async function POST(request: Request) {
  const blacklisted = await checkBlacklistedRequest(request);
  if (blacklisted) {
    return blacklisted;
  }

  return withRateLimit(
    request,
    "createPost",
    ipIdentifier(request, "post"),
    async () => {
      // Publishing needs an account. Inside the rate limited block on purpose:
      // see `unauthorized` in src/lib/guards.ts.
      const session = await readSession();

      if (!session) {
        return unauthorized();
      }

      const userBlacklisted = await checkBlacklistedRequest(request, session.userId);
      if (userBlacklisted) {
        return userBlacklisted;
      }

      const body = await request.json().catch(() => null);

      const parsed = createListingSchema.safeParse(body);

      if (!parsed.success) {
        return badRequest(
          "Revisá los datos del aviso.",
          fieldErrors(parsed.error.issues),
        );
      }

      const input = parsed.data;

      const photo = await verifyPublicationPhoto({
        key: input.photoKey,
        contentType: input.photoContentType,
        receipt: input.photoReceipt,
      }, session.userId);

      if (!photo.ok) {
        const message =
          REJECTION_MESSAGES[photo.reason] ?? "No pudimos validar la foto.";

        return problemResponse({
          status: 400,
          title: "Foto inválida",
          detail: message,
          errors: { photoKey: [message] },
        });
      }

      const created = await createListing(input, { userId: session.userId });

      // The private token travels once, in an HttpOnly cookie scoped to the
      // success page. It is never returned in the JSON body, never stored in
      // plaintext, and never visible to client JavaScript.
      const response = Response.json(
        { id: created.id, path: created.path, photoUrl: created.photoUrl },
        { status: 201 },
      );

      response.headers.append(
        "set-cookie",
        serializeTokenCookie(created.id, created.token),
      );

      // A new listing must appear on the cached pages right away. Expire
      // immediately rather than serving a stale list for one request.
      revalidateTag(LISTINGS_TAG, { expire: 0 });

      return response;
    },
  );
}
