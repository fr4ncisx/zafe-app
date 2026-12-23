import type { RedactionBox } from "@/validations/photo-review";

export function redactionBoxBetween(start: { x: number; y: number }, end: { x: number; y: number }): RedactionBox {
  return {
    x: Math.min(start.x, end.x),
    y: Math.min(start.y, end.y),
    width: Math.max(1, Math.abs(end.x - start.x)),
    height: Math.max(1, Math.abs(end.y - start.y)),
  };
}
