/**
 * Image rules shared by the presign route, the upload verification and the
 * tests. Pure functions only, no AWS and no environment access.
 */

export const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
] as const;

export type AllowedImageType = (typeof ALLOWED_IMAGE_TYPES)[number];

/** Hard cap enforced after upload. Presigned PUT cannot limit the body. */
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

/** Bytes needed to identify every supported format. */
export const SNIFF_BYTES = 16;

const EXTENSION_BY_TYPE: Record<AllowedImageType, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
};

export function isAllowedImageType(value: string): value is AllowedImageType {
  return (ALLOWED_IMAGE_TYPES as readonly string[]).includes(value);
}

export function extensionForType(contentType: AllowedImageType): string {
  return EXTENSION_BY_TYPE[contentType];
}

function startsWithAscii(bytes: Uint8Array, ascii: string, offset = 0): boolean {
  if (bytes.length < offset + ascii.length) {
    return false;
  }

  for (let index = 0; index < ascii.length; index += 1) {
    if (bytes[offset + index] !== ascii.charCodeAt(index)) {
      return false;
    }
  }

  return true;
}

/**
 * Identifies the format from the magic bytes. A declared Content-Type is
 * never trusted: an attacker can upload a script named photo.jpg.
 */
export function sniffImageMime(bytes: Uint8Array): AllowedImageType | null {
  if (startsWithAscii(bytes, "\xff\xd8\xff")) {
    return "image/jpeg";
  }

  if (
    startsWithAscii(bytes, "\x89PNG\r\n\x1a\n") &&
    // Second chunk must be an IHDR header.
    startsWithAscii(bytes, "IHDR", 12)
  ) {
    return "image/png";
  }

  if (
    startsWithAscii(bytes, "RIFF") &&
    startsWithAscii(bytes, "WEBP", 8)
  ) {
    return "image/webp";
  }

  if (startsWithAscii(bytes, "ftyp", 4)) {
    const brand = String.fromCharCode(...bytes.subarray(8, 12));

    if (brand === "avif" || brand === "avis") {
      return "image/avif";
    }
  }

  return null;
}
