import { describe, expect, it } from "vitest";

import { publicPhotoKeyFromUrl } from "./public-photo-url";

const baseUrl = "https://photos.example.test/public";
const key = "2026/10/123e4567-e89b-12d3-a456-426614174000.webp";

describe("publicPhotoKeyFromUrl", () => {
  it("extracts a generated key from the configured public base URL", () => {
    expect(publicPhotoKeyFromUrl(`${baseUrl}/${key}`, baseUrl)).toBe(key);
  });

  it.each([
    ["a different host", `https://attacker.example/${key}`],
    ["a different base path", `https://photos.example.test/private/${key}`],
    ["a query string", `${baseUrl}/${key}?redirect=https://attacker.example`],
    ["a fragment", `${baseUrl}/${key}#fragment`],
    ["an encoded path", `${baseUrl}/2026/10/%2e%2e/file.webp`],
    ["an invalid object name", `${baseUrl}/2026/10/photo.webp`],
  ])("rejects %s", (_reason, photoUrl) => {
    expect(publicPhotoKeyFromUrl(photoUrl, baseUrl)).toBeNull();
  });

  it("rejects an invalid configured base URL", () => {
    expect(publicPhotoKeyFromUrl(`${baseUrl}/${key}`, "not-a-url")).toBeNull();
  });
});
