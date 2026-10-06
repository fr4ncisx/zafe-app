/**
 * Writes a sample JPEG with EXIF metadata, the kind a phone produces.
 *
 * Usage:
 *   bun run photo:sample
 *
 * Handy for exercising the upload flow locally: it produces a file whose GPS
 * coordinates must disappear once the server re-encodes it.
 */
import { mkdir, writeFile } from "node:fs/promises";

import sharp from "sharp";

const OUTPUT_DIR = process.env.SAMPLE_DIR ?? "tmp";
const OUTPUT = `${OUTPUT_DIR}/sample-photo.jpg`;

await mkdir(OUTPUT_DIR, { recursive: true });

const buffer = await sharp({
  create: {
    width: 2400,
    height: 1800,
    channels: 3,
    background: { r: 255, g: 122, b: 69 },
  },
})
  .withMetadata({
    orientation: 6,
    density: 96,
    exif: {
      IFD0: {
        Make: "Sample",
        Model: "Sample Phone",
        Software: "ojete dev tools",
      },
      // IFD3 is the Exif sub-IFD, where the GPS tags live. Values are written
      // as rationals and only as strings.
      IFD3: {
        GPSLatitude: "31/1 38/1 0/1",
        GPSLongitude: "60/1 42/1 0/1",
      },
    },
  })
  .jpeg({ quality: 92 })
  .toBuffer();

await writeFile(OUTPUT, buffer);

const before = await sharp(buffer).metadata();

console.log(`Wrote ${OUTPUT}`);
console.log(`  bytes: ${buffer.byteLength}`);
console.log(`  size: ${before.width}x${before.height}`);
console.log(`  exif present: ${Boolean(before.exif)}`);
console.log("");
console.log("Upload it from /publish, then confirm the stored object lost its EXIF:");
console.log(`  curl -s -o ${OUTPUT_DIR}/stored.jpg "<OBJECT_STORAGE_PUBLIC_BASE_URL>/<key>"`);
console.log(`  bun run photo:inspect ${OUTPUT_DIR}/stored.jpg`);
