/** Shared shapes between the publish form and the map picker. */

import { LOCATION_KINDS } from "@/types/listing-location";
import type { LocationKind as SharedLocationKind } from "@/types/listing-location";

export { LOCATION_KINDS };
export type LocationKind = SharedLocationKind;

export type LocationValue = {
  kind: LocationKind;
  lat: number;
  lng: number;
  /** Meters. Only used by `AREA`. */
  radiusM?: number;
  /** `[lng, lat]` pairs. Only used by `ROUTE`. */
  line?: [number, number][];
  /** Identifier from `src/data/lines` when a predefined line was chosen. */
  routeId?: string;
};

export const DEFAULT_LOCATION: LocationValue = {
  kind: "POINT",
  lat: -31.6333,
  lng: -60.7,
};

/** Radius a zone starts with, in meters. */
export const DEFAULT_AREA_RADIUS_M = 300;

/**
 * Switches the kind of location, carrying over only what still applies.
 *
 * A zone needs its radius the moment it becomes a zone: the preset would show
 * 300 m while the value stayed empty, and publishing would be refused with
 * "Indicá el radio de la zona". Leaving a route drops its line and route id, so the value
 * on hand always matches what the map is showing.
 */
export function withLocationKind(
  location: LocationValue,
  kind: LocationKind,
): LocationValue {
  if (kind === "AREA") {
    return {
      ...location,
      kind,
      radiusM: location.radiusM ?? DEFAULT_AREA_RADIUS_M,
      line: undefined,
      routeId: undefined,
    };
  }

  if (kind === "ROUTE") {
    return {
      ...location,
      kind,
      radiusM: undefined,
      line: location.line ?? [],
      routeId: location.routeId,
    };
  }

  return {
    ...location,
    kind,
    radiusM: undefined,
    line: undefined,
    routeId: undefined,
  };
}

/** Labels rendered in the interface, in Spanish. */
export const LOCATION_KIND_LABELS: Record<LocationKind, string> = {
  POINT: "Un pin exacto en el mapa",
  AREA: "Un círculo alrededor del lugar (radio en metros)",
  ROUTE: "Una línea de colectivo seleccionada",
};

export type PhotoUpload = {
  key: string;
  contentType: string;
  receipt: string;
};
