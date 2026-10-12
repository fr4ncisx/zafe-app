import { z } from "zod";

import { listingTypeSchema, locationKindSchema } from "@/validations/listing";

/**
 * Hard cap on page size. Without it a single request could ask for the whole
 * table and turn a public endpoint into a scraping tool.
 */
export const MAX_PAGE_SIZE = 50;

export const DEFAULT_PAGE_SIZE = 20;

/** Upper bound on page number, so a deep link cannot force a huge OFFSET. */
export const MAX_PAGE_NUMBER = 500;

/** Accepts anything `Date` understands, including the `YYYY-MM-DD` a date input sends. */
const dateStringSchema = z
  .string()
  .trim()
  .max(40)
  .refine((value) => !Number.isNaN(Date.parse(value)), "Fecha inválida");

function optionalDateString() {
  return dateStringSchema
    .optional()
    .transform((value) => (value === undefined ? undefined : new Date(value)));
}

/**
 * An empty value means "no filter", not "invalid".
 *
 * A radio group always submits its value, so the filter form on the home page
 * sends `type=` and `category=` when the visitor picks "Todos" or "Cualquiera",
 * and a form field left blank sends `q=`. Without this the whole search is
 * rejected and the page quietly falls back to listing everything, which looks
 * exactly like a search that found something.
 */
function emptyMeansAbsent<T extends z.ZodType>(schema: T) {
  return z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    schema,
  );
}

const queryBooleanSchema = z.preprocess(
  (value) => {
    if (value === "true") return true;
    if (value === "false") return false;
    if (value === "") return undefined;
    return value;
  },
  z.boolean().default(false),
);

/**
 * A category slug or a tag, as they appear in a url.
 *
 * The tagger writes these, so the accepted shape is exactly what it produces:
 * folded, lowercase letters, with a hyphen where a space would be. Validating
 * the same rule in two places would let one drift from the other.
 */
const termSchema = z
  .string()
  .trim()
  .min(1)
  .max(24)
  .regex(/^[a-z0-9-]+$/, "Término inválido");

export const categorySlugSchema = termSchema;

export const tagListSchema = z.preprocess((value) => {
  // A url carries a list as one value, so `tags=llave,gato` arrives as a string
  // and has to become an array before the array schema can look at it.
  if (typeof value !== "string") {
    return value;
  }

  const terms = value
    .split(",")
    .map((term) => term.trim())
    .filter((term) => term.length > 0);

  return terms.length > 0 ? terms : undefined;
}, z.array(termSchema).max(10, "No podés filtrar por más de diez tags").default([]));

/**
 * Which end of the list the visitor wants.
 *
 * Two options and not a menu. Every option beyond those two would be an ordering
 * nobody has asked for, and an ordering nobody uses is a query the database has
 * to plan for on every request.
 */
export const listingOrderSchema = z.enum(["recent", "oldest"]);

export const DEFAULT_LISTING_ORDER = "recent" as const;

export const listingQuerySchema = z
  .object({
    page: emptyMeansAbsent(
      z.coerce
        .number({ message: "Página inválida" })
        .int("La página debe ser un número entero")
        .min(1, "La página empieza en 1")
        .max(MAX_PAGE_NUMBER, "Llegaste demasiado lejos")
        .default(1),
    ),
    limit: emptyMeansAbsent(
      z.coerce
        .number({ message: "Límite inválido" })
        .int("El límite debe ser un número entero")
        .min(1, "El mínimo es 1 aviso por página")
        .max(MAX_PAGE_SIZE, `El máximo es ${MAX_PAGE_SIZE} avisos por página`)
        .default(DEFAULT_PAGE_SIZE),
    ),
    type: emptyMeansAbsent(listingTypeSchema.optional()),
    /** One category slug, or several tags to carry at once. */
    category: emptyMeansAbsent(categorySlugSchema.optional()),
    tags: emptyMeansAbsent(tagListSchema),
    kind: emptyMeansAbsent(locationKindSchema.optional()),
    order: emptyMeansAbsent(listingOrderSchema.default(DEFAULT_LISTING_ORDER)),
    q: emptyMeansAbsent(z.string().trim().max(120).optional()),
    from: emptyMeansAbsent(optionalDateString()),
    to: emptyMeansAbsent(optionalDateString()),
    /**
     * Resolved listings stay reachable by direct link, so the detail view needs
     * to read them. Public listings never expose this parameter.
     */
    includeResolved: queryBooleanSchema,
  })
  .refine(
    (value) =>
      !value.from || !value.to || value.from.getTime() <= value.to.getTime(),
    { message: "El rango de fechas es inválido", path: ["from"] },
  );

export type ListingQuery = z.infer<typeof listingQuerySchema>;

/** Reads a validated listing query out of a URL, ignoring junk values. */
export function parseListingQuery(
  input: Record<string, string | string[] | undefined>,
): ListingQuery {
  const flattened: Record<string, string> = {};

  for (const [key, value] of Object.entries(input)) {
    if (typeof value === "string") {
      flattened[key] = value;
    }
  }

  const parsed = listingQuerySchema.safeParse(flattened);

  if (!parsed.success) {
    // Fall back to the first page of everything rather than erroring on a
    // hand edited or stale link.
    return listingQuerySchema.parse({});
  }

  return parsed.data;
}

/**
 * Flattens a query into the string and number pairs that belong in an href.
 * Dates become ISO strings, which the schema parses back.
 */
export function toLinkQuery(query: ListingQuery): Record<
  string,
  string | number | undefined
> {
  return {
    q: query.q,
    type: query.type,
    category: query.category,
    tags: query.tags.length > 0 ? query.tags.join(",") : undefined,
    kind: query.kind,
    // The default never travels in an href, so the commonest link on the site is
    // the short one and a shared url does not carry a parameter that changes
    // nothing.
    order: query.order === DEFAULT_LISTING_ORDER ? undefined : query.order,
    from: query.from?.toISOString(),
    to: query.to?.toISOString(),
    page: query.page,
    limit: query.limit === DEFAULT_PAGE_SIZE ? undefined : query.limit,
  };
}
