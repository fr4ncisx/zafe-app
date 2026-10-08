import { withRateLimit } from "@/lib/guards";
import { getClientIp, rateLimitKey } from "@/lib/rate-limit";
import { badRequest, notFound } from "@/lib/problem";
import { incrementShareCount } from "@/services/listing-lifecycle";
import { listingIdSchema } from "@/validations/listing";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  const { id } = await context.params;

  const parsedId = listingIdSchema.safeParse(id);

  if (!parsedId.success) {
    return badRequest("Identificador inválido.");
  }

  const listingId = parsedId.data;
  const ip = getClientIp(request.headers);

  return withRateLimit(
    request,
    "shareByListing",
    rateLimitKey.shareByListing(listingId, ip),
    async () => {
      const result = await incrementShareCount(listingId);

      if (!result.ok) {
        return notFound("Este aviso no existe o ya fue borrado.");
      }

      return Response.json({ ok: true, shareCount: result.shareCount });
    },
  );
}
