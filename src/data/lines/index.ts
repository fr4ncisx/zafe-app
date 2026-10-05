import santaFeSantoTome from "@/data/lines/santa-fe-santo-tome.json";

/**
 * Predefined bus lines. Each file under `src/data/lines` is a GeoJSON
 * LineString in `[lng, lat]` order, the same order the map and PostGIS use.
 *
 * The bundled Santa Fe to Santo Tome line is an approximation used to exercise
 * the flow. Replace the coordinates with OpenStreetMap `route=bus` data before
 * launch, and keep the `approximate` flag honest until then.
 */
export type PredefinedRoute = {
  id: string;
  name: string;
  approximate: boolean;
  /** `[lng, lat]` pairs. */
  path: [number, number][];
};

type RouteFile = {
  properties?: { id?: string; name?: string; approximate?: boolean };
  features?: {
    properties?: { id?: string; name?: string; approximate?: boolean };
    geometry?: { type?: string; coordinates?: number[][] };
  }[];
};

function parse(file: RouteFile): PredefinedRoute | null {
  const feature = file.features?.[0];

  if (!feature || feature.geometry?.type !== "LineString") {
    return null;
  }

  const id = feature.properties?.id ?? file.properties?.id;
  const name = feature.properties?.name ?? file.properties?.name;
  const coordinates = feature.geometry.coordinates ?? [];

  if (!id || !name || coordinates.length < 2) {
    return null;
  }

  return {
    id,
    name,
    approximate: feature.properties?.approximate ?? file.properties?.approximate ?? false,
    path: coordinates.map(([lng, lat]) => [lng, lat] as [number, number]),
  };
}

const files: RouteFile[] = [santaFeSantoTome as RouteFile];

export const PREDEFINED_ROUTES: PredefinedRoute[] = files
  .map(parse)
  .filter((route): route is PredefinedRoute => route !== null);

export function findPredefinedRoute(id: string): PredefinedRoute | undefined {
  return PREDEFINED_ROUTES.find((route) => route.id === id);
}
