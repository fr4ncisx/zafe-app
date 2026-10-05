import { describe, expect, it } from "vitest";

import {
  ALLOWED_IMAGE_TYPES,
  MAX_PHOTO_BYTES,
  SNIFF_BYTES,
  extensionForType,
  isAllowedImageType,
  sniffImageMime,
} from "./image";

function asciiBytes(value: string, padTo = SNIFF_BYTES): Uint8Array {
  const bytes = new Uint8Array(Math.max(padTo, value.length));

  for (let index = 0; index < value.length; index += 1) {
    bytes[index] = value.charCodeAt(index) & 0xff;
  }

  return bytes;
}

describe("image", () => {
  it("caps uploads at 5 MB", () => {
    expect(MAX_PHOTO_BYTES).toBe(5 * 1024 * 1024);
  });

  it("only allows the four reviewed formats", () => {
    expect([...ALLOWED_IMAGE_TYPES]).toEqual([
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/avif",
    ]);
    expect(isAllowedImageType("image/jpeg")).toBe(true);
    expect(isAllowedImageType("image/svg+xml")).toBe(false);
    expect(isAllowedImageType("application/pdf")).toBe(false);
  });

  it("maps every allowed type to an extension", () => {
    for (const type of ALLOWED_IMAGE_TYPES) {
      expect(extensionForType(type)).toMatch(/^[a-z0-9]+$/);
    }
    expect(extensionForType("image/jpeg")).toBe("jpg");
  });

  it("detects jpeg", () => {
    expect(sniffImageMime(asciiBytes("\xff\xd8\xff\xe0"))).toBe("image/jpeg");
  });

  it("detects png", () => {
    const bytes = asciiBytes("\x89PNG\r\n\x1a\n");
    bytes.set(asciiBytes("IHDR", 4), 12);

    expect(sniffImageMime(bytes)).toBe("image/png");
  });

  it("detects webp", () => {
    const bytes = asciiBytes("RIFF");
    bytes.set(asciiBytes("WEBP", 4), 8);

    expect(sniffImageMime(bytes)).toBe("image/webp");
  });

  it("detects avif", () => {
    const bytes = new Uint8Array(SNIFF_BYTES);
    bytes.set(asciiBytes("ftyp", 4), 4);
    bytes.set(asciiBytes("avif", 4), 8);

    expect(sniffImageMime(bytes)).toBe("image/avif");
  });

  it("rejects a script disguised as a photo", () => {
    expect(sniffImageMime(asciiBytes("<script>alert(1)</script>"))).toBeNull();
    expect(sniffImageMime(asciiBytes("<?php echo 1; ?>"))).toBeNull();
  });

  it("rejects an svg document outright", () => {
    expect(
      sniffImageMime(asciiBytes('<svg xmlns="http://www.w3.org/2000/svg">')),
    ).toBeNull();
    expect(sniffImageMime(asciiBytes('<?xml version="1.0"?>'))).toBeNull();
  });

  it("returns null for empty and short buffers", () => {
    expect(sniffImageMime(new Uint8Array())).toBeNull();
    expect(sniffImageMime(new Uint8Array([0xff, 0xd8]))).toBeNull();
  });

  it("does not mistake a png header without ihdr for a png", () => {
    expect(sniffImageMime(asciiBytes("\x89PNG\r\n\x1a\n"))).toBeNull();
  });

  it("rejects a riff container that is not webp", () => {
    const bytes = asciiBytes("RIFF");
    bytes.set(asciiBytes("WAVE", 4), 8);

    expect(sniffImageMime(bytes)).toBeNull();
  });
});
