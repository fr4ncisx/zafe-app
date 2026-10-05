import { describe, expect, it } from "vitest";

import {
  DEFAULT_AREA_RADIUS_M,
  DEFAULT_LOCATION,
  withLocationKind,
  type LocationValue,
} from "./types";

describe("withLocationKind", () => {
  it("gives a zone its default radius", () => {
    const zone = withLocationKind(DEFAULT_LOCATION, "AREA");

    expect(zone.kind).toBe("AREA");
    expect(zone.radiusM).toBe(DEFAULT_AREA_RADIUS_M);
  });

  it("keeps a radius the visitor already chose", () => {
    const chosen: LocationValue = { ...DEFAULT_LOCATION, radiusM: 1_500 };

    expect(withLocationKind(chosen, "AREA").radiusM).toBe(1_500);
  });

  it("keeps the coordinates when the kind changes", () => {
    const moved: LocationValue = {
      kind: "POINT",
      lat: -31.62,
      lng: -60.66,
    };

    const zone = withLocationKind(moved, "AREA");

    expect(zone.lat).toBe(-31.62);
    expect(zone.lng).toBe(-60.66);
  });

  it("starts a route with an empty line", () => {
    const route = withLocationKind(DEFAULT_LOCATION, "ROUTE");

    expect(route.kind).toBe("ROUTE");
    expect(route.line).toEqual([]);
    expect(route.radiusM).toBeUndefined();
  });

  it("drops the points of a route when leaving it", () => {
    const route: LocationValue = {
      ...DEFAULT_LOCATION,
      kind: "ROUTE",
      line: [
        [-60.7, -31.63],
        [-60.69, -31.62],
      ],
      routeId: "santa-fe-santo-tome",
    };

    const point = withLocationKind(route, "POINT");

    expect(point.line).toBeUndefined();
    expect(point.routeId).toBeUndefined();
  });

  it("drops the radius of a zone when leaving it", () => {
    const zone = withLocationKind(DEFAULT_LOCATION, "AREA");

    expect(withLocationKind(zone, "POINT").radiusM).toBeUndefined();
    expect(withLocationKind(zone, "ROUTE").radiusM).toBeUndefined();
  });

  it("starts a fresh line when coming back to a route", () => {
    const route: LocationValue = {
      ...DEFAULT_LOCATION,
      kind: "ROUTE",
      line: [[-60.7, -31.63]],
    };

    expect(withLocationKind(route, "POINT").line).toBeUndefined();
    expect(withLocationKind(withLocationKind(route, "POINT"), "ROUTE").line).toEqual([]);
  });
});
