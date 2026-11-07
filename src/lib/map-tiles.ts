export type MapLayerMode = "streets" | "satellite";

export const ESRI_WORLD_STREET_TILES =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}";

export const ESRI_WORLD_IMAGERY_TILES =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";

export function getMapTileUrl(mode: MapLayerMode = "streets"): string {
  return mode === "satellite"
    ? ESRI_WORLD_IMAGERY_TILES
    : ESRI_WORLD_STREET_TILES;
}

export function getMapAttribution(mode: MapLayerMode = "streets"): string {
  return mode === "satellite"
    ? 'Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and GIS User Community'
    : '&copy; <a href="https://www.esri.com/">Esri</a>, &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
}

export function cartoTileUrl(modeOrFallback?: boolean | MapLayerMode): string {
  if (modeOrFallback === "satellite") {
    return ESRI_WORLD_IMAGERY_TILES;
  }
  return ESRI_WORLD_STREET_TILES;
}

export function mapAttribution(modeOrFallback?: boolean | MapLayerMode): string {
  if (modeOrFallback === "satellite") {
    return getMapAttribution("satellite");
  }
  return getMapAttribution("streets");
}

export const MAP_ATTRIBUTION = getMapAttribution("streets");
export const hasCartoApiKey = false;
