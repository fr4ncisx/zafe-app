import { stripHtml } from "@/lib/text";

const MAX_SLUG_LENGTH = 80;

/**
 * URL friendly slug: ascii only, lowercase, hyphen separated. Spanish accents
 * are folded instead of dropped, so "Perdí mi gato en Ángel" becomes
 * "perdi-mi-gato-en-angel".
 */
export function buildSlug(title: string): string {
  const slug = stripHtml(title)
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, MAX_SLUG_LENGTH)
    .replace(/-+$/g, "");

  return slug || "aviso";
}

/** Canonical path of a listing: `/post/{id}/{slug}`. */
export function listingPath(id: string, title: string): string {
  return `/post/${id}/${buildSlug(title)}`;
}
