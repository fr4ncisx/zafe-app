const ESRI_WORLD_STREET_TILES =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}";
const CARTO_TILES =
  "https://{s}.basemaps.cartocdn.com/rastertiles/light_all/{z}/{x}/{y}.png";
const PUBLIC_FALLBACK_TILES =
  "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

const cartoApiKey = process.env.NEXT_PUBLIC_CARTO_API_KEY?.trim();

export const hasCartoApiKey = Boolean(cartoApiKey);

export function buildCartoTileUrl(
  apiKey: string | undefined,
  usePublicFallback = false,
): string {
  if (usePublicFallback || !apiKey) {
    return PUBLIC_FALLBACK_TILES;
  }

  return `${CARTO_TILES}?key=${encodeURIComponent(apiKey)}`;
}

export function cartoTileUrl(usePublicFallback = false): string {
  if (usePublicFallback) {
    return PUBLIC_FALLBACK_TILES;
  }
  if (cartoApiKey) {
    return buildCartoTileUrl(cartoApiKey, false);
  }
  return ESRI_WORLD_STREET_TILES;
}

export const MAP_ATTRIBUTION =
  '&copy; <a href="https://www.esri.com/">Esri</a>, OpenStreetMap';
