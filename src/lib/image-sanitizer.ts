import sharp from "sharp";

import {
  MAX_PHOTO_BYTES,
  SNIFF_BYTES,
  sniffImageMime,
  type AllowedImageType,
} from "@/lib/image";

/**
 * Longest edge kept for a published photo. Phones send 12 MP files, the web
 * only needs enough for a card and a detail hero.
 */
export const MAX_EDGE = 1600;

const QUALITY = 82;

export type PhotoRejection =
  | "missing"
  | "too-large"
  | "type-mismatch"
  | "not-an-image"
  | "too-small"
  | "unreadable";

export type SanitizeResult =
  | {
      ok: true;
      bytes: Uint8Array;
      width: number;
      height: number;
      contentType: AllowedImageType;
    }
  | { ok: false; reason: PhotoRejection };

function outputFormat(): {
  format: "webp";
  outputType: AllowedImageType;
} {
  return { format: "webp", outputType: "image/webp" };
}

export async function sanitizeImageBytes(input: {
  bytes: Uint8Array;
  contentType: AllowedImageType;
}): Promise<SanitizeResult> {
  const { bytes, contentType } = input;

  if (bytes.length === 0) {
    return { ok: false, reason: "missing" };
  }

  if (bytes.length > MAX_PHOTO_BYTES) {
    return { ok: false, reason: "too-large" };
  }

  if (bytes.length < SNIFF_BYTES) {
    return { ok: false, reason: "too-small" };
  }

  const sniffed = sniffImageMime(bytes.subarray(0, SNIFF_BYTES));

  if (!sniffed || sniffed !== contentType) {
    return { ok: false, reason: "not-an-image" };
  }

  const { format, outputType } = outputFormat();

  try {
    // `.rotate()` with no argument applies the EXIF orientation to the pixels,
    // then the re-encode drops every metadata field including GPS.
    const { data, info } = await sharp(bytes)
      .rotate()
      .resize({
        width: MAX_EDGE,
        height: MAX_EDGE,
        fit: "inside",
        withoutEnlargement: true,
      })
      .toFormat(format, { quality: QUALITY })
      .toBuffer({ resolveWithObject: true });

    return {
      ok: true,
      bytes: new Uint8Array(data),
      width: info.width,
      height: info.height,
      contentType: outputType,
    };
  } catch {
    return { ok: false, reason: "unreadable" };
  }
}

export const photoLimits = {
  maxBytes: MAX_PHOTO_BYTES,
  maxEdge: MAX_EDGE,
} as const;
