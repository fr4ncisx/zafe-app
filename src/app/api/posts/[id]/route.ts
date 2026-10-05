import { badRequest, notFound, problemResponse } from "@/lib/problem";
import { deleteListing } from "@/services/listing-lifecycle";
import { listingIdSchema } from "@/validations/listing";

type RouteContext = { params: Promise<{ id: string }> };

/**
 * Deletes a listing. The private token travels in the `x-delete-token` header,
 * never in the query string, so it stays out of access logs and referrers.
 */
export async function DELETE(request: Request, context: RouteContext) {
  const { id } = await context.params;

  const parsedId = listingIdSchema.safeParse(id);

  if (!parsedId.success) {
    return badRequest("Identificador inválido.");
  }

  const token = request.headers.get("x-delete-token");

  const result = await deleteListing(parsedId.data, token);

  if (result.ok) {
    return Response.json({ deleted: result.id });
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
