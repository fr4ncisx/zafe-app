import "server-only";

import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * The peach mark as bytes, for the Open Graph images.
 *
 * Separate from `PeachLogo` on purpose. That module renders an `img` by url and
 * belongs in the browser graph; this one reads from disk, which cannot. Mixing
 * them put a `node:fs` import in a chunk the browser bundler had to write, and
 * the build failed with "the chunking context does not support external modules".
 *
 * Satori cannot fetch a url while it renders, so the bytes have to be inline. The
 * cost is a base64 copy of a 27 kB png inside two server only modules, and the
 * benefit is that nothing in the page payload grows.
 *
 * Reading at module load means a missing file fails the build, which is the moment
 * worth finding out about rather than the first share of a listing.
 */
const OG_FILE = join(process.cwd(), "src", "components", "brand", "peach-og.png");

const MIME = "image/png";

let cached: string | undefined;

/** Inline `data:` uri for the mark, at the size the Open Graph images show it. */
export function peachDataUri(): string {
  cached ??= `data:${MIME};base64,${readFileSync(OG_FILE).toString("base64")}`;

  return cached;
}