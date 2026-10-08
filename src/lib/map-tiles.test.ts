import { describe, expect, it } from "vitest";

import { buildCartoTileUrl } from "./map-tiles";

describe("buildCartoTileUrl", () => {
  it("encodes the public key in the CARTO tile URL", () => {
    expect(buildCartoTileUrl("key with spaces")).toContain(
      "key=key%20with%20spaces",
    );
  });

  it("falls back to the public tile URL without a key", () => {
    expect(buildCartoTileUrl(undefined)).not.toContain("api_key");
    expect(buildCartoTileUrl("invalid", true)).not.toContain("api_key");
  });
});
