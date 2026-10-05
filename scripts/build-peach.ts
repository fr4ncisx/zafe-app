/**
 * Builds the peach mark from the original artwork.
 *
 * The artwork is a 160 px raster with a transparent background, which is what
 * the owner supplied. Two things have to happen to it before it can be a logo:
 *
 * 1. The colour under the transparent pixels has to go. The original carries the
 *    peach's own shadow in the RGB channels of pixels whose alpha is zero, and
 *    while most renderers premultiply and never look at it, anything that
 *    resamples in straight alpha drags that dark red into the visible edge. A
 *    halo around the mark is the kind of defect nobody reports and everybody
 *    sees.
 * 2. It has to exist at the sizes it is drawn at. The interface shows it at 30,
 *    40 and 56 px and an Open Graph card shows it at up to 320 px, so one file
 *    would either be soft where it is large or waste bytes where it is small.
 *
 * The 320 px version is an upscale. It is not as sharp as the original at 1:1,
 * and it cannot be: there is no more detail in the source than there is. A
 * Lanczos resample with a light sharpen is as close as it gets, and the card
 * consumers render that image at roughly half width anyway.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

import sharp from "sharp";
import type { Sharp } from "sharp";

const ROOT = process.cwd();

/** The artwork as supplied. Tracked, and the only file that is not generated. */
const SOURCE = join(ROOT, "src", "components", "brand", "peach.png");

/** What the interface renders, at the sizes it renders it. */
const UI_OUTPUT = join(ROOT, "public", "brand", "peach.png");

/** What the Open Graph images render, at the size they render it. */
const OG_OUTPUT = join(ROOT, "src", "components", "brand", "peach-og.png");

const UI_SIZE = 160;
const OG_SIZE = 320;

/**
 * Zeroes the colour of every fully transparent pixel.
 *
 * The scan is a single pass over the raw buffer. A pixel whose alpha is zero is
 * invisible, so whatever its channels hold is undefined, and leaving a dark
 * residue there is how a mark grows a dark rim.
 */
function clearHiddenColour(
  data: Buffer,
  width: number,
  height: number,
  channels: number,
): number {
  let cleared = 0;

  for (let pixel = 0; pixel < width * height; pixel += 1) {
    const offset = pixel * channels;

    if (data[offset + 3] === 0) {
      data[offset] = 0;
      data[offset + 1] = 0;
      data[offset + 2] = 0;
      cleared += 1;
    }
  }

  return cleared;
}

async function clean(source: Buffer) {
  const { data, info } = await sharp(source)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const cleared = clearHiddenColour(data, info.width, info.height, info.channels);

  return {
    cleaned: sharp(data, {
      raw: { width: info.width, height: info.height, channels: info.channels },
    }),
    cleared,
    size: `${info.width}x${info.height}`,
  };
}

async function write(target: string, pipeline: Sharp): Promise<number> {
  // No `palette` key at all, even set to false. Naming the option makes sharp
  // take a different encoder path that is five times the size for the same
  // pixels: 48 kB instead of 9 kB for the interface file. Measured, not guessed.
  const bytes = await pipeline
    .png({ compressionLevel: 9, effort: 10 })
    .toBuffer();

  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, bytes);

  return bytes.length;
}

function kib(bytes: number): string {
  return `${(bytes / 1024).toFixed(1)} kB`;
}

async function main() {
  const source = await readFile(SOURCE);
  const { cleaned, cleared, size } = await clean(source);

  const uiBytes = await write(
    UI_OUTPUT,
    cleaned.clone().resize(UI_SIZE, UI_SIZE, { fit: "inside", kernel: "lanczos3" }),
  );

  const ogBytes = await write(
    OG_OUTPUT,
    cleaned
      .clone()
      .resize(OG_SIZE, OG_SIZE, { fit: "inside", kernel: "lanczos3" })
      // Undoes part of what the upscale softened. Sigma below one leaves the
      // shape alone and only recovers the edge.
      .sharpen({ sigma: 0.6 }),
  );

  process.stdout.write(
    [
      `origen ${size}, ${cleared} píxeles transparentes sin color de fondo`,
      `interfaz ${UI_SIZE}px ${kib(uiBytes)} -> ${UI_OUTPUT}`,
      `open graph ${OG_SIZE}px ${kib(ogBytes)} -> ${OG_OUTPUT}`,
      "",
    ].join("\n"),
  );
}

await main();