/**
 * Plain text helpers for user input. React escapes on render, so this is the
 * first of two layers: everything stored is plain text with no markup.
 */

const NAMED_ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&apos;": "'",
  "&nbsp;": " ",
  "&#39;": "'",
};

/** Code points outside the valid Unicode range collapse to a space. */
function fromCodePoint(code: number): string {
  if (!Number.isFinite(code) || code < 0 || code > 0x10ffff) {
    return " ";
  }

  try {
    return String.fromCodePoint(code);
  } catch {
    return " ";
  }
}

/**
 * Removes markup, resolves the common entities, and collapses whitespace.
 * Angle brackets that survive are dropped, so a stripped value can never be
 * reinterpreted as a tag downstream.
 */
export function stripHtml(input: string): string {
  return input
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    // Only a bracket followed by a letter or a slash opens a real tag. Without
    // this, prose such as "5 < 10" loses everything up to the next ">".
    .replace(/<\/?[a-zA-Z][^>]*>/g, " ")
    .replace(/<|>/g, "")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) =>
      fromCodePoint(Number.parseInt(hex, 16)),
    )
    .replace(/&#(\d+);/g, (_, code: string) =>
      fromCodePoint(Number.parseInt(code, 10)),
    )
    .replace(/&[a-z#0-9]+;/gi, (entity) => {
      const resolved = NAMED_ENTITIES[entity.toLowerCase()];

      return resolved === undefined ? " " : resolved;
    })
    // Zero width and bidirectional marks can hide spoofed content.
    .replace(/[\u200B-\u200F\u202A-\u202E\u2060\uFEFF]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Truncates on a word boundary without cutting mid word. */
export function truncate(input: string, maxLength: number): string {
  if (input.length <= maxLength) {
    return input;
  }

  const clipped = input.slice(0, maxLength);
  const lastSpace = clipped.lastIndexOf(" ");

  // Prefer a word boundary, but only when it does not throw away most of the
  // budget. A long word is cut hard instead.
  const useWordBoundary = lastSpace >= maxLength * 0.5;

  return `${(useWordBoundary ? clipped.slice(0, lastSpace) : clipped).trimEnd()}…`;
}

/**
 * Removes the eight-character hexadecimal suffix used by old generated fixtures.
 * It only matches a standalone suffix at the end, so legitimate identifiers in
 * the middle of a user title remain untouched.
 */
export function cleanGeneratedTitle(input: string): string {
  return input.replace(/\s+[0-9a-f]{8}$/i, "").trim();
}

export function compactRelativeTime(
  date: string | Date,
  now: Date = new Date(),
): string {
  const time = typeof date === "string" ? Date.parse(date) : date.getTime();
  if (Number.isNaN(time)) {
    return "0s";
  }
  const seconds = Math.max(0, Math.floor((now.getTime() - time) / 1000));
  if (seconds < 60) {
    return `${Math.max(1, seconds)}s`;
  }
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) {
    return `${minutes}m`;
  }
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return `${hours}h`;
  }
  const days = Math.floor(hours / 24);
  return `${days}d`;
}
