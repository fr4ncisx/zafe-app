export function createQuinticRamp(
  direction: "to bottom" | "to right",
  fadePercent = 18,
): string {
  const steps = 12;
  const stops: string[] = [];

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const v = t * t * t * (t * (t * 6 - 15) + 10);
    const alpha = Math.max(0, Math.min(1, v)).toFixed(3);
    const pos = (t * fadePercent).toFixed(2);
    stops.push(`rgba(0,0,0,${alpha}) ${pos}%`);
  }

  stops.push(`#000 ${(100 - fadePercent).toFixed(2)}%`);

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const v = t * t * t * (t * (t * 6 - 15) + 10);
    const alpha = Math.max(0, Math.min(1, 1 - v)).toFixed(3);
    const pos = (100 - fadePercent + t * fadePercent).toFixed(2);
    stops.push(`rgba(0,0,0,${alpha}) ${pos}%`);
  }

  return `linear-gradient(${direction}, ${stops.join(", ")})`;
}
