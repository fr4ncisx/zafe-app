import { enforce, getClientIp, rateLimitKey } from "@/lib/rate-limit";
import { badRequest, notFound, tooManyRequests } from "@/lib/problem";
import { incrementViewCount } from "@/services/listing-lifecycle";
import { listingIdSchema } from "@/validations/listing";
import { prisma } from "@/lib/prisma";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  const { id } = await context.params;

  const parsedId = listingIdSchema.safeParse(id);

  if (!parsedId.success) {
    return badRequest("Identificador inválido.");
  }

  const listingId = parsedId.data;
  const ip = getClientIp(request.headers);

  const globalLimit = await enforce("viewByIp", rateLimitKey.viewByIp(ip));

  if (!globalLimit.ok) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((globalLimit.reset - Date.now()) / 1000),
    );
    return tooManyRequests(
      "Demasiados intentos desde esta conexión. Probá de nuevo más tarde.",
      retryAfterSeconds,
    );
  }

  const dedupeCheck = await enforce(
    "viewByListing",
    rateLimitKey.viewByListing(listingId, ip),
  );

  if (dedupeCheck.ok) {
    const result = await incrementViewCount(listingId);

    if (!result.ok) {
      return notFound("Este aviso no existe o ya fue borrado.");
    }

    return Response.json({
      ok: true,
      viewCount: result.viewCount,
      alreadyCounted: false,
    });
  }

  const listing = await prisma.listing.findUnique({
    where: { id: listingId },
    select: { viewCount: true },
  });

  if (!listing) {
    return notFound("Este aviso no existe o ya fue borrado.");
  }

  return Response.json({
    ok: true,
    viewCount: listing.viewCount,
    alreadyCounted: true,
  });
}
