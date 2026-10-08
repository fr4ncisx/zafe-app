const CARTO_TILES =
  "https://{s}.basemaps.cartocdn.com/rastertiles/light_all/{z}/{x}/{y}.png";
const PUBLIC_FALLBACK_TILES =
  "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";

const cartoApiKey = process.env.NEXT_PUBLIC_CARTO_API_KEY?.trim();

export const hasCartoApiKey = Boolean(cartoApiKey);

export function buildCartoTileUrl(
  apiKey: string | undefined,
  usePublicFallback = false,
): string {
  if (!apiKey || usePublicFallback) {
    return PUBLIC_FALLBACK_TILES;
  }

  return `${CARTO_TILES}?key=${encodeURIComponent(apiKey)}`;
}

export function cartoTileUrl(usePublicFallback = false): string {
  return buildCartoTileUrl(cartoApiKey, usePublicFallback);
}
