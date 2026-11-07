import { describe, expect, it } from "vitest";

import {
  ESRI_WORLD_IMAGERY_TILES,
  ESRI_WORLD_STREET_TILES,
  getMapAttribution,
  getMapTileUrl,
} from "./map-tiles";

describe("map tiles", () => {
  it("provides stable Esri street tiles for street mode", () => {
    expect(getMapTileUrl("streets")).toBe(ESRI_WORLD_STREET_TILES);
    expect(getMapAttribution("streets")).toContain("Esri");
    expect(getMapAttribution("streets")).toContain("OpenStreetMap");
  });

  it("provides high-resolution satellite imagery tiles for satellite mode", () => {
    expect(getMapTileUrl("satellite")).toBe(ESRI_WORLD_IMAGERY_TILES);
    expect(getMapAttribution("satellite")).toContain("Esri");
    expect(getMapAttribution("satellite")).toContain("Source: Esri");
  });
});
