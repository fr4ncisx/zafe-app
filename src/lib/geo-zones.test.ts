import { describe, expect, it } from "vitest";
import {
  METROPOLITAN_BOUNDS,
  isPointInPolygon,
  isPointInWaterBody,
} from "./geo-zones";

describe("geo-zones", () => {
  it("encloses the entire metropolitan conurbation within bounds", () => {
    const locations = [
      { name: "Santa Fe Capital", lat: -31.6333, lng: -60.7 },
      { name: "Santo Tomé", lat: -31.6667, lng: -60.7667 },
      { name: "Sauce Viejo", lat: -31.7667, lng: -60.8333 },
      { name: "Recreo", lat: -31.4833, lng: -60.7333 },
      { name: "Monte Vera", lat: -31.5167, lng: -60.6833 },
      { name: "Rincón", lat: -31.6, lng: -60.6 },
      { name: "Colastiné Norte", lat: -31.6167, lng: -60.6167 },
      { name: "Arroyo Leyes", lat: -31.55, lng: -60.55 },
      { name: "Los Zapallos (km 26)", lat: -31.455, lng: -60.485 },
      { name: "Paraná", lat: -31.7333, lng: -60.5333 },
      { name: "San Benito", lat: -31.782, lng: -60.442 },
      { name: "Oro Verde", lat: -31.825, lng: -60.518 },
    ];

    for (const loc of locations) {
      expect(loc.lat).toBeGreaterThanOrEqual(METROPOLITAN_BOUNDS.minLat);
      expect(loc.lat).toBeLessThanOrEqual(METROPOLITAN_BOUNDS.maxLat);
      expect(loc.lng).toBeGreaterThanOrEqual(METROPOLITAN_BOUNDS.minLng);
      expect(loc.lng).toBeLessThanOrEqual(METROPOLITAN_BOUNDS.maxLng);
    }
  });

  it("detects points inside Laguna Setúbal and Laguna Leyes water bodies", () => {
    expect(isPointInWaterBody(-31.642, -60.677)).toBe(true);
    expect(isPointInWaterBody(-31.62, -60.665)).toBe(true);
    expect(isPointInWaterBody(-31.58, -60.65)).toBe(true);
    expect(isPointInWaterBody(-31.55, -60.65)).toBe(true);
    expect(isPointInWaterBody(-31.48, -60.58)).toBe(true);
    expect(isPointInWaterBody(-31.43, -60.62)).toBe(true);
  });

  it("detects points inside Río Paraná channels and delta wetlands", () => {
    expect(isPointInWaterBody(-31.71, -60.55)).toBe(true);
    expect(isPointInWaterBody(-31.715, -60.54)).toBe(true);
    expect(isPointInWaterBody(-31.68, -60.58)).toBe(true);
    expect(isPointInWaterBody(-31.66, -60.63)).toBe(true);
    expect(isPointInWaterBody(-31.74, -60.65)).toBe(true);
    expect(isPointInWaterBody(-31.62, -60.59)).toBe(true);
    expect(isPointInWaterBody(-31.57, -60.58)).toBe(true);
    expect(isPointInWaterBody(-31.46, -60.42)).toBe(true);
  });

  it("detects points inside Río Salado floodplains and delta", () => {
    expect(isPointInWaterBody(-31.49, -60.76)).toBe(true);
    expect(isPointInWaterBody(-31.6, -60.75)).toBe(true);
    expect(isPointInWaterBody(-31.61, -60.745)).toBe(true);
    expect(isPointInWaterBody(-31.64, -60.75)).toBe(true);
    expect(isPointInWaterBody(-31.675, -60.74)).toBe(true);
    expect(isPointInWaterBody(-31.695, -60.73)).toBe(true);
  });

  it("detects points inside Riacho Santa Fe and port water basins", () => {
    expect(isPointInWaterBody(-31.655, -60.695)).toBe(true);
    expect(isPointInWaterBody(-31.65, -60.692)).toBe(true);
    expect(isPointInWaterBody(-31.655, -60.69)).toBe(true);
  });

  it("detects points inside Río Coronda water body", () => {
    expect(isPointInWaterBody(-31.7, -60.735)).toBe(true);
    expect(isPointInWaterBody(-31.77, -60.81)).toBe(true);
    expect(isPointInWaterBody(-31.85, -60.85)).toBe(true);
  });

  it("permits points on solid ground and inhabited urban sectors", () => {
    expect(isPointInWaterBody(-31.645, -60.708)).toBe(false);
    expect(isPointInWaterBody(-31.636, -60.697)).toBe(false);
    expect(isPointInWaterBody(-31.638, -60.686)).toBe(false);
    expect(isPointInWaterBody(-31.64, -60.672)).toBe(false);
    expect(isPointInWaterBody(-31.641, -60.665)).toBe(false);
    expect(isPointInWaterBody(-31.605, -60.684)).toBe(false);
    expect(isPointInWaterBody(-31.545, -60.705)).toBe(false);
    expect(isPointInWaterBody(-31.662, -60.713)).toBe(false);
    expect(isPointInWaterBody(-31.65, -60.701)).toBe(false);
    expect(isPointInWaterBody(-31.658, -60.685)).toBe(false);
    expect(isPointInWaterBody(-31.492, -60.732)).toBe(false);
    expect(isPointInWaterBody(-31.528, -60.683)).toBe(false);
    expect(isPointInWaterBody(-31.666, -60.758)).toBe(false);
    expect(isPointInWaterBody(-31.662, -60.765)).toBe(false);
    expect(isPointInWaterBody(-31.71, -60.815)).toBe(false);
    expect(isPointInWaterBody(-31.77, -60.835)).toBe(false);
    expect(isPointInWaterBody(-31.643, -60.635)).toBe(false);
    expect(isPointInWaterBody(-31.65, -60.62)).toBe(false);
    expect(isPointInWaterBody(-31.615, -60.612)).toBe(false);
    expect(isPointInWaterBody(-31.583, -60.605)).toBe(false);
    expect(isPointInWaterBody(-31.53, -60.54)).toBe(false);
    expect(isPointInWaterBody(-31.455, -60.475)).toBe(false);
    expect(isPointInWaterBody(-31.732, -60.528)).toBe(false);
    expect(isPointInWaterBody(-31.72, -60.53)).toBe(false);
    expect(isPointInWaterBody(-31.722, -60.536)).toBe(false);
    expect(isPointInWaterBody(-31.718, -60.565)).toBe(false);
    expect(isPointInWaterBody(-31.7, -60.505)).toBe(false);
    expect(isPointInWaterBody(-31.825, -60.518)).toBe(false);
    expect(isPointInWaterBody(-31.785, -60.44)).toBe(false);
    expect(isPointInWaterBody(-31.705, -60.425)).toBe(false);
  });

  it("calculates point-in-polygon correctly for custom geometric polygons", () => {
    const square: [number, number][] = [
      [0, 0],
      [10, 0],
      [10, 10],
      [0, 10],
    ];

    expect(isPointInPolygon([5, 5], square)).toBe(true);
    expect(isPointInPolygon([15, 5], square)).toBe(false);
    expect(isPointInPolygon([-1, 5], square)).toBe(false);
    expect(isPointInPolygon([5, 12], square)).toBe(false);
  });
});
