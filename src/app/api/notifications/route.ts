import { problemResponse } from "@/lib/problem";

/**
 * Email alerts. Not planned, on purpose.
 *
 * The site sends no mail at all, and `/privacidad` says so. The table that would
 * have held the addresses is gone, because a table collecting addresses nobody
 * collects is a liability rather than a stub. The route answers 501 instead of
 * 404 so that a client written against it gets a sentence rather than a mystery.
 *
 * This is not the live updates stream, which is `/api/stream`: that one pushes
 * what changed to a browser that is already open, sends nothing, and stores
 * nothing.
 */
export async function POST() {
  return problemResponse({
    status: 501,
    title: "Todavía no",
    detail:
      "Las alertas por email llegan en una etapa siguiente. Guardá el enlace privado del aviso por ahora.",
  });
}
