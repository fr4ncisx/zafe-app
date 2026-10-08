import "server-only";

import { readFileSync } from "node:fs";
import { join } from "node:path";

const OG_FILE = join(process.cwd(), "src", "components", "brand", "clover.png");
const MIME = "image/png";

let cached: string | undefined;

export function cloverDataUri(): string {
  cached ??= `data:${MIME};base64,${readFileSync(OG_FILE).toString("base64")}`;

  return cached;
}
