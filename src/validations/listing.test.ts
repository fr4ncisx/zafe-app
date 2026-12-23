import { describe, expect, it } from "vitest";

import { listingIdSchema, listingTypeSchema, locationKindSchema } from "./listing";

describe("listing frontend validation schemas", () => {
  it("validates listing types and location kinds", () => {
    expect(listingTypeSchema.safeParse("LOST").success).toBe(true);
    expect(listingTypeSchema.safeParse("FOUND").success).toBe(true);
    expect(listingTypeSchema.safeParse("OTHER").success).toBe(false);

    expect(locationKindSchema.safeParse("POINT").success).toBe(true);
    expect(locationKindSchema.safeParse("AREA").success).toBe(true);
    expect(locationKindSchema.safeParse("ROUTE").success).toBe(true);
    expect(locationKindSchema.safeParse("POLYGON").success).toBe(false);
  });

  it("validates listing UUIDs", () => {
    expect(listingIdSchema.safeParse("11111111-1111-4111-8111-111111111111").success).toBe(true);
    expect(listingIdSchema.safeParse("not-a-uuid").success).toBe(false);
  });
});
