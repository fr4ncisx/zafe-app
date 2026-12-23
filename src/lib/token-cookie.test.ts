import { describe, expect, it } from "vitest";

import { parsePendingToken } from "./token-cookie";

const VALID_ID = "11111111-1111-4111-8111-111111111111";
const VALID_TOKEN = "a".repeat(43);

describe("parsePendingToken", () => {
  it("parses valid listingId and token pairs", () => {
    expect(parsePendingToken(encodeURIComponent(`${VALID_ID}:${VALID_TOKEN}`))).toEqual({
      listingId: VALID_ID,
      token: VALID_TOKEN,
    });
  });

  it("returns null for absent, malformed, or invalid values", () => {
    expect(parsePendingToken(undefined)).toBeNull();
    expect(parsePendingToken("")).toBeNull();
    expect(parsePendingToken("%E0%A4%A")).toBeNull();
    expect(parsePendingToken(`not-a-uuid:${VALID_TOKEN}`)).toBeNull();
    expect(parsePendingToken(`${VALID_ID}:short`)).toBeNull();
  });
});
