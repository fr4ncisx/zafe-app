/**
 * Search normalization.
 *
 * A visitor types "camara" and expects to find "Cámara". They type "gato
 * naranja" and expect a notice titled "Gato naranja con collar" no matter which
 * word comes first. Neither works with a plain `ILIKE '%term%'` on the original
 * text, so the searchable text is folded once on write and the term is folded
 * on read, and the words are matched one by one.
 */

/**
 * Lowercases and removes the accents, so "Cámara" and "camara" become the same
 * string on both sides of the comparison.
 */
export function foldForSearch(input: string): string {
  return input
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

/**
 * Strips what `LIKE` treats as a wildcard. Prisma builds the pattern for
 * `contains` without escaping, so a visitor searching for "50%" would match
 * everything otherwise.
 */
export function sanitizeSearchTerm(input: string): string {
  return input
    .replace(/[%_\\]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
}

/** True when the term is worth putting in a query. */
export function isSearchable(term: string | undefined): term is string {
  return typeof term === "string" && term.length > 0;
}

/** Longest single word accepted, so one huge token cannot slow the query. */
const MAX_TERM_LENGTH = 40;

/**
 * Most words accepted from one query. Six covers "gato naranja con collar verde
 * azul" and anything longer is a paste, not a search.
 */
const MAX_TERMS = 6;

/**
 * Turns what a visitor typed into the terms to match, folded and ready.
 *
 * Returns an empty array when there is nothing to look for, which the caller
 * reads as "no text filter".
 */
export function buildSearchTerms(query: string | undefined): string[] {
  if (!isSearchable(query)) {
    return [];
  }

  const folded = foldForSearch(sanitizeSearchTerm(query));

  const terms: string[] = [];

  for (const word of folded.split(" ")) {
    const term = word.slice(0, MAX_TERM_LENGTH);

    if (term.length === 0 || terms.includes(term)) {
      continue;
    }

    terms.push(term);

    if (terms.length === MAX_TERMS) {
      break;
    }
  }

  return terms;
}

/**
 * The text a listing is searched by: title, description and location label,
 * folded. Written once when the notice is created and never read by the client.
 */
export function listingSearchText(listing: {
  title: string;
  description: string;
  locationLabel: string;
  /** Read out of the text by the tagger. Searchable like any other word. */
  tags?: readonly string[];
}): string {
  const tags = listing.tags?.length ? ` ${listing.tags.join(" ")}` : "";

  return foldForSearch(
    `${listing.title} ${listing.description} ${listing.locationLabel}${tags}`,
  );
}
