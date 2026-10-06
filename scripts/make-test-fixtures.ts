/**
 * Generates the image fixtures used by the end to end tests.
 *
 * Usage:
 *   bun run fixtures:images
 *   FIXTURE_PHOTOS=picsum bun run fixtures:images
 *
 * Four kinds of file are written, all under `tests/fixtures`:
 *   - `listing-photo.jpg`, a real photograph downloaded from the network, with
 *     EXIF added, the kind a phone produces.
 *   - `listing-photo-b.jpg` and `-c.jpg`, two more real photographs, so a card
 *     list is not three copies of one picture and the crop can be judged against
 *     different subjects.
 *   - `not-an-image.jpg`, a text file renamed to look like a photo, used to
 *     prove the server side magic byte check rejects it.
 *   - `not-a-photo.txt`, a text file with a text content type, used to prove
 *     the browser side type check rejects it.
 *
 * The photographs used to be generated: a flat orange rectangle with the words
 * "foto de prueba" on it. That was enough to prove the upload path and useless
 * for looking at the site, because a rectangle has no subject, no depth and no
 * edges, and those are exactly what a crop destroys. A real photograph shows
 * what the interface actually does to somebody's lost keys.
 *
 * `FIXTURE_PHOTOS=generated` goes back to the drawn rectangle, which is the
 * right answer for an offline machine and the wrong one for a design review.
 *
 * Picsum serves photographs under the Unsplash terms and needs no key. The ids
 * are pinned so a failing test can be reproduced; pass `FIXTURE_SEED` to pick a
 * different set for a look at the site. If the network is not there, the script
 * falls back to the drawn rectangle and says so, rather than failing a CI job
 * over a picture.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

import sharp from "sharp";

const OUTPUT_DIR = join(process.cwd(), "tests", "fixtures");

await mkdir(OUTPUT_DIR, { recursive: true });

/**
 * The drawn rectangle, kept as the offline fallback and the EXIF donor.
 *
 * It is also the donor for EXIF rather than the download, because writing EXIF
 * means re-encoding, and re-encoding with sharp is the same code path either
 * way. Downloading and re-encoding is what a phone does, so the fixture is a
 * phone output and not a file that merely claims to be one.
 */
async function drawnPhoto(width: number, height: number, label: string) {
  return sharp({
    create: {
      width,
      height,
      channels: 3,
      background: { r: 255, g: 122, b: 69 },
    },
  })
    .composite([
      {
        input: Buffer.from(
          `<svg width="${width}" height="${height}">
            <rect width="${width}" height="${height}" fill="#ff7a45"/>
            <rect x="${width * 0.09}" y="${height * 0.11}" width="${width * 0.82}" height="${height * 0.78}" rx="28" fill="#fff9f5"/>
            <text x="${width / 2}" y="${height / 2}" font-family="sans-serif" font-size="${Math.round(width / 19)}" fill="#2b2118" text-anchor="middle">${label}</text>
          </svg>`,
        ),
        top: 0,
        left: 0,
      },
    ])
    .jpeg({ quality: 88 })
    .toBuffer();
}

const MODE = process.env.FIXTURE_PHOTOS === "generated" ? "generated" : "picsum";
const SEED = process.env.FIXTURE_SEED ?? "pinned";

/**
 * Pinned ids for the same photograph every run.
 *
 * Reproducible beats varied here. A fixture that changes each run turns a red
 * test into a story nobody can retell, and the crop does not need variety to be
 * judged, it needs one subject seen twice.
 */
const PINNED = [
  { id: "1080", label: "gato" },
  { id: "1025", label: "perro" },
  { id: "1039", label: "llaves" },
] as const;

/** The same three, for when the point is to see the site and not to retest it. */
const SEEDED = [
  { id: "237", label: "jardin" },
  { id: "302", label: "playa" },
  { id: "431", label: "bosque" },
] as const;

const wanted = MODE === "generated" ? PINNED : SEED === "pinned" ? PINNED : SEEDED;
const names = ["listing-photo", "listing-photo-b", "listing-photo-c"];

let downloaded = 0;

for (const [index, { id, label }] of wanted.entries()) {
  const file = join(OUTPUT_DIR, `${names[index]}.jpg`);

  let base: Buffer | null = null;

  if (MODE === "picsum") {
    try {
      // 1600x1200 is bigger than any box the site renders into, so the optimiser
      // has something real to downscale rather than an already tiny source.
      const response = await fetch(`https://picsum.photos/id/${id}/1600/1200.jpg`, {
        signal: AbortSignal.timeout(20_000),
      });

      if (response.ok) {
        base = Buffer.from(await response.arrayBuffer());
        downloaded += 1;
      }
    } catch {
      base = null;
    }
  }

  const source = base ?? (await drawnPhoto(900, 700, `foto de prueba`));

  // EXIF goes on last, on whatever ended up being the source.
  const withExif = await sharp(source)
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

  await writeFile(file, withExif);

  console.log(
    `Wrote ${file} (${withExif.byteLength} bytes, ${base ? `photograph ${id}, ${label}` : "drawn fallback"})`,
  );
}

if (MODE === "picsum" && downloaded === 0) {
  console.warn(
    "No photograph could be downloaded. Every fixture is the drawn rectangle; set FIXTURE_PHOTOS=generated to say so on purpose.",
  );
}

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

console.log(`Wrote ${join(OUTPUT_DIR, "not-an-image.jpg")} (text file, named as a photo)`);
console.log(`Wrote ${join(OUTPUT_DIR, "not-a-photo.txt")} (text file, text/plain)`);
