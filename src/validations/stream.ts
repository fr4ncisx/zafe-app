import { z } from "zod";

import { listingTypeSchema } from "@/validations/listing";

/**
 * The stream's query.
 *
 * One parameter, and it is validated because it reaches a raw query. `type` is
 * what decides which tab the live updates belong to: a pill on the lost tab that
 * counts a found aviso is a lie, and one that says "1 new" every time the other
 * side publishes teaches people to ignore it.
 */
export const streamQuerySchema = z.object({
  type: z
    .preprocess(
      (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
      listingTypeSchema.optional(),
    ),
});

export type StreamQuery = z.infer<typeof streamQuerySchema>;

/** Reads the stream query out of a request url, ignoring anything unexpected. */
export function parseStreamQuery(url: string): StreamQuery {
  const type = new URL(url).searchParams.get("type");
  const parsed = streamQuerySchema.safeParse({ type });

  return parsed.success ? parsed.data : {};
}