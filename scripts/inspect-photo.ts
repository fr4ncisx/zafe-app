/**
 * Prints the metadata of an image file, used to confirm that stored photos lost
 * their EXIF data.
 *
 * Usage:
 *   bun run photo:inspect tmp/stored.jpg
 */
import { stat } from "node:fs/promises";

import sharp from "sharp";

const target = process.argv[2];

if (!target) {
  console.error("Usage: bun run photo:inspect <file>");
  process.exit(1);
}

const metadata = await sharp(target).metadata();
const { size } = await stat(target);

console.log(`format: ${metadata.format}`);
console.log(`size: ${metadata.width}x${metadata.height}`);
console.log(`bytes: ${size}`);
console.log(`exif: ${metadata.exif ? "PRESENT" : "absent"}`);
console.log(`orientation: ${metadata.orientation ?? "absent"}`);
console.log(`density: ${metadata.density ?? "absent"}`);

if (metadata.exif) {
  console.log("");
  console.log("This file still carries EXIF metadata.");
  process.exit(1);
}
