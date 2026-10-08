import sharp from "sharp";
import { describe, expect, it } from "vitest";

import { MAX_PHOTO_BYTES } from "@/lib/image";

import { photoLimits, sanitizeImageBytes } from "./image-sanitizer";

async function makeJpeg(
  width = 200,
  height = 150,
  options: { orientation?: number; metadata?: boolean } = {},
) {
  const base = sharp({
    create: {
      width,
      height,
      channels: 3,
      background: { r: 240, g: 122, b: 69 },
    },
  });

  const pipeline =
    options.metadata === false
      ? base
      : base.withMetadata({
          ...(options.orientation ? { orientation: options.orientation } : {}),
          density: 96,
        });

  return new Uint8Array(await pipeline.jpeg({ quality: 95 }).toBuffer());
}

async function makePng(width = 100, height = 100) {
  const buffer = await sharp({
    create: {
      width,
      height,
      channels: 4,
      background: { r: 47, g: 122, b: 58, alpha: 1 },
    },
  })
    .png()
    .toBuffer();

  return new Uint8Array(buffer);
}

async function makeWebp(width = 100, height = 100) {
  const buffer = await sharp({
    create: {
      width,
      height,
      channels: 3,
      background: { r: 255, g: 249, b: 245 },
    },
  })
    .webp()
    .toBuffer();

  return new Uint8Array(buffer);
}

describe("sanitizeImageBytes", () => {
  it("re-encodes a valid jpeg", async () => {
    const result = await sanitizeImageBytes({
      bytes: await makeJpeg(),
      contentType: "image/jpeg",
    });

    expect(result.ok).toBe(true);

    if (!result.ok) {
      return;
    }

    expect(result.contentType).toBe("image/webp");
    expect(result.width).toBe(200);
    expect(result.height).toBe(150);
    expect(result.bytes.length).toBeGreaterThan(0);
  });

  it("strips exif metadata", async () => {
    const original = await makeJpeg(200, 150, {
      orientation: 6,
      metadata: true,
    });

    const withExif = await sharp(original).metadata();
    expect(withExif.exif).toBeDefined();

    const result = await sanitizeImageBytes({
      bytes: original,
      contentType: "image/jpeg",
    });

    expect(result.ok).toBe(true);

    if (!result.ok) {
      return;
    }

    const sanitized = await sharp(result.bytes).metadata();

    expect(sanitized.exif).toBeUndefined();
    expect(sanitized.orientation).toBeUndefined();
  });

  it("applies the exif orientation to the pixels", async () => {
    // Orientation 6 means "rotate 90 degrees", so a 200x150 image becomes 150x200.
    const result = await sanitizeImageBytes({
      bytes: await makeJpeg(200, 150, { orientation: 6, metadata: true }),
      contentType: "image/jpeg",
    });

    expect(result.ok).toBe(true);

    if (!result.ok) {
      return;
    }

    expect(result.width).toBe(150);
    expect(result.height).toBe(200);
  });

  it("caps the longest edge", async () => {
    const result = await sanitizeImageBytes({
      bytes: await makeJpeg(3000, 2000, { metadata: false }),
      contentType: "image/jpeg",
    });

    expect(result.ok).toBe(true);

    if (!result.ok) {
      return;
    }

    expect(Math.max(result.width, result.height)).toBe(photoLimits.maxEdge);
    expect(result.width).toBeLessThanOrEqual(3000);
  });

  it("does not enlarge a small image", async () => {
    const result = await sanitizeImageBytes({
      bytes: await makeJpeg(40, 30, { metadata: false }),
      contentType: "image/jpeg",
    });

    expect(result.ok).toBe(true);

    if (!result.ok) {
      return;
    }

    expect(result.width).toBe(40);
    expect(result.height).toBe(30);
  });

  it("normalizes png to webp", async () => {
    const result = await sanitizeImageBytes({
      bytes: await makePng(),
      contentType: "image/png",
    });

    expect(result.ok).toBe(true);

    if (!result.ok) {
      return;
    }

    expect(result.contentType).toBe("image/webp");
  });

  it("keeps webp as webp", async () => {
    const result = await sanitizeImageBytes({
      bytes: await makeWebp(),
      contentType: "image/webp",
    });

    expect(result.ok).toBe(true);

    if (!result.ok) {
      return;
    }

    expect(result.contentType).toBe("image/webp");
  });

  it("rejects a script declared as a photo", async () => {
    const bytes = new TextEncoder().encode(
      "<script>alert('steal')</script>".padEnd(64, " "),
    );

    const result = await sanitizeImageBytes({
      bytes,
      contentType: "image/jpeg",
    });

    expect(result).toEqual({ ok: false, reason: "not-an-image" });
  });

  it("rejects a png declared as a jpeg", async () => {
    const result = await sanitizeImageBytes({
      bytes: await makePng(),
      contentType: "image/jpeg",
    });

    expect(result).toEqual({ ok: false, reason: "not-an-image" });
  });

  it("rejects a truncated image with valid magic bytes", async () => {
    const full = await makeJpeg();
    const result = await sanitizeImageBytes({
      bytes: full.slice(0, 40),
      contentType: "image/jpeg",
    });

    expect(result).toEqual({ ok: false, reason: "unreadable" });
  });

  it("rejects an empty buffer", async () => {
    const result = await sanitizeImageBytes({
      bytes: new Uint8Array(),
      contentType: "image/jpeg",
    });

    expect(result).toEqual({ ok: false, reason: "missing" });
  });

  it("rejects a buffer shorter than the magic bytes", async () => {
    const result = await sanitizeImageBytes({
      bytes: new Uint8Array([0xff, 0xd8, 0xff]),
      contentType: "image/jpeg",
    });

    expect(result).toEqual({ ok: false, reason: "too-small" });
  });

  it("rejects a buffer above the cap before decoding it", async () => {
    const oversized = new Uint8Array(MAX_PHOTO_BYTES + 1);

    const result = await sanitizeImageBytes({
      bytes: oversized,
      contentType: "image/jpeg",
    });

    expect(result).toEqual({ ok: false, reason: "too-large" });
  });
});
