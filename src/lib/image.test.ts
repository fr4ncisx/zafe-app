import { describe, expect, it } from "vitest";

import { ALLOWED_IMAGE_TYPES, isAllowedImageType, MAX_PHOTO_BYTES } from "./image";

describe("image frontend contract", () => {
  it("accepts only supported web image MIME types", () => {
    for (const mime of ALLOWED_IMAGE_TYPES) {
      expect(isAllowedImageType(mime)).toBe(true);
    }
    expect(isAllowedImageType("image/svg+xml")).toBe(false);
    expect(isAllowedImageType("application/pdf")).toBe(false);
  });

  it("caps photo size at 5 MB", () => {
    expect(MAX_PHOTO_BYTES).toBe(5 * 1024 * 1024);
  });
});
