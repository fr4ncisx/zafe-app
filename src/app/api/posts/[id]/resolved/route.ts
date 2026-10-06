import { badRequest, notFound, problemResponse } from "@/lib/problem";
import { resolveListing } from "@/services/listing-lifecycle";
import { listingIdSchema, resolveReasonSchema } from "@/validations/listing";

type RouteContext = { params: Promise<{ id: string }> };

/**
 * Marks a listing as resolved. It leaves the listings but keeps its direct
 * link, so anyone who saw it learns that it was found.
 *
 * The body may carry why it was closed. A request without one is accepted and
 * stored as `UNKNOWN`, because an old bookmarked link or a client that predates
 * the question must keep working: refusing it would break the private link
 * somebody saved months ago, which is the one thing on this site that cannot be
 * asked for again.
 */
export async function PATCH(request: Request, context: RouteContext) {
  const { id } = await context.params;

  const parsedId = listingIdSchema.safeParse(id);

  if (!parsedId.success) {
    return badRequest("Identificador inválido.");
  }

  const token = request.headers.get("x-delete-token");

  const body = await request.json().catch(() => null);
  const parsedBody = resolveReasonSchema.safeParse(body?.reason);

  const result = await resolveListing(
    parsedId.data,
    token,
    parsedBody.success ? parsedBody.data : "UNKNOWN",
  );

  if (result.ok) {
    return Response.json({ resolved: result.id });
  }

  if (result.reason === "not-found") {
    return notFound("Este aviso no existe o ya fue borrado.");
  }

  return problemResponse({
    status: 401,
    title: "Enlace inválido",
    detail:
      "El enlace no corresponde a este aviso. Si perdiste el enlace original no hay forma de recuperarlo.",
  });
}
