export const METROPOLITAN_BOUNDS = {
  minLat: -32.1,
  maxLat: -31.4,
  minLng: -60.88,
  maxLng: -60.4,
} as const;

export const SANTA_FE_BOUNDS = METROPOLITAN_BOUNDS;

export const UNINHABITABLE_WATER_BODIES: [number, number][][] = [
  [
    [-60.682, -31.644],
    [-60.682, -31.635],
    [-60.68, -31.615],
    [-60.678, -31.57],
    [-60.675, -31.52],
    [-60.67, -31.45],
    [-60.66, -31.4],
    [-60.56, -31.4],
    [-60.56, -31.46],
    [-60.565, -31.5],
    [-60.585, -31.56],
    [-60.62, -31.6],
    [-60.635, -31.625],
    [-60.66, -31.632],
    [-60.674, -31.638],
    [-60.676, -31.644],
  ],
  [
    [-60.785, -31.4],
    [-60.745, -31.4],
    [-60.745, -31.52],
    [-60.735, -31.58],
    [-60.735, -31.65],
    [-60.725, -31.685],
    [-60.735, -31.705],
    [-60.75, -31.685],
    [-60.75, -31.67],
    [-60.785, -31.6],
  ],
  [
    [-60.698, -31.648],
    [-60.688, -31.648],
    [-60.688, -31.662],
    [-60.698, -31.662],
  ],
  [
    [-60.725, -31.675],
    [-60.665, -31.665],
    [-60.635, -31.65],
    [-60.58, -31.675],
    [-60.572, -31.71],
    [-60.572, -31.715],
    [-60.575, -31.75],
    [-60.585, -31.85],
    [-60.62, -32.05],
    [-60.87, -32.05],
    [-60.86, -31.85],
    [-60.825, -31.77],
    [-60.805, -31.73],
    [-60.74, -31.7],
  ],
  [
    [-60.58, -31.69],
    [-60.538, -31.705],
    [-60.538, -31.715],
    [-60.568, -31.718],
    [-60.572, -31.73],
    [-60.585, -31.73],
    [-60.585, -31.705],
  ],
  [
    [-60.6, -31.64],
    [-60.595, -31.615],
    [-60.585, -31.57],
    [-60.535, -31.53],
    [-60.51, -31.5],
    [-60.46, -31.45],
    [-60.43, -31.42],
    [-60.4, -31.42],
    [-60.4, -31.64],
  ],
];

export function isPointInPolygon(
  point: [number, number],
  polygon: [number, number][],
): boolean {
  const [lng, lat] = point;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i];
    const [xj, yj] = polygon[j];
    const intersect =
      yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function isPointInWaterBody(lat: number, lng: number): boolean {
  const point: [number, number] = [lng, lat];
  for (const polygon of UNINHABITABLE_WATER_BODIES) {
    if (isPointInPolygon(point, polygon)) {
      return true;
    }
  }
  return false;
}
