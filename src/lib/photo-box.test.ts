import { describe, expect, it } from "vitest";
import { redactionBoxBetween } from "./photo-box";

describe("manual redaction bounds", () => {
  it.each([
    [{ x: 4, y: 6 }, { x: 20, y: 16 }],
    [{ x: 20, y: 16 }, { x: 4, y: 6 }],
    [{ x: 4, y: 16 }, { x: 20, y: 6 }],
  ])("covers the selected area regardless of drag direction", (start, end) => {
    expect(redactionBoxBetween(start, end)).toEqual({ x: 4, y: 6, width: 16, height: 10 });
  });

  it("keeps a zero-distance gesture within a valid one-pixel mask", () => {
    expect(redactionBoxBetween({ x: 0, y: 0 }, { x: 0, y: 0 })).toEqual({ x: 0, y: 0, width: 1, height: 1 });
  });
});
