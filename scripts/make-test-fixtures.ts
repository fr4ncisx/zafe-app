/**
 * Generates the image fixtures used by the end to end tests.
 *
 * Usage:
 *   bun run fixtures:images
 *
 * Three files are written, all under `tests/fixtures`:
 *   - `listing-photo.jpg`, a real JPEG with EXIF, the kind a phone produces.
 *   - `not-an-image.jpg`, a text file renamed to look like a photo, used to
 *     prove the server side magic byte check rejects it.
 *   - `not-a-photo.txt`, a text file with a text content type, used to prove
 *     the browser side type check rejects it.
 *
 * They are generated rather than committed: the bytes depend on the installed
 * sharp version, and the end to end job in CI runs this command itself.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

import sharp from "sharp";

const OUTPUT_DIR = join(process.cwd(), "tests", "fixtures");

await mkdir(OUTPUT_DIR, { recursive: true });

/** A listing photo with EXIF, the kind a phone produces. */
const photo = await sharp({
  create: {
    width: 900,
    height: 700,
    channels: 3,
    background: { r: 255, g: 122, b: 69 },
  },
})
  .composite([
    {
      input: Buffer.from(
        `<svg width="900" height="700">
          <rect width="900" height="700" fill="#ff7a45"/>
          <rect x="80" y="80" width="740" height="540" rx="28" fill="#fff9f5"/>
          <text x="450" y="360" font-family="sans-serif" font-size="46" fill="#2b2118" text-anchor="middle">foto de prueba</text>
        </svg>`,
      ),
      top: 0,
      left: 0,
    },
  ])
  .withMetadata({
    orientation: 1,
    density: 96,
    exif: {
      IFD0: { Make: "Sample", Model: "Sample Phone" },
      IFD3: {
        GPSLatitude: "31/1 38/1 0/1",
        GPSLongitude: "60/1 42/1 0/1",
      },
    },
  })
  .jpeg({ quality: 88 })
  .toBuffer();

await writeFile(join(OUTPUT_DIR, "listing-photo.jpg"), photo);

/** Not an image, whatever the client claims it is. */
await writeFile(
  join(OUTPUT_DIR, "not-an-image.jpg"),
  "<script>alert('esto no es una foto')</script>".padEnd(2048, " "),
);

/** A file the browser itself reports as text/plain. */
await writeFile(
  join(OUTPUT_DIR, "not-a-photo.txt"),
  "esto es un archivo de texto, no una foto\n".repeat(40),
);

console.log(`Wrote ${join(OUTPUT_DIR, "listing-photo.jpg")} (${photo.byteLength} bytes, with EXIF)`);
console.log(`Wrote ${join(OUTPUT_DIR, "not-an-image.jpg")} (text file, named as a photo)`);
console.log(`Wrote ${join(OUTPUT_DIR, "not-a-photo.txt")} (text file, text/plain)`);
