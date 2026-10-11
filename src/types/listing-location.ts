export const LOCATION_KINDS = ["POINT", "AREA", "ROUTE"] as const;

export type LocationKind = (typeof LOCATION_KINDS)[number];

export const LOCATION_KIND_OPTIONS = [
  { value: "POINT", label: "Punto exacto" },
  { value: "AREA", label: "Rango aproximado" },
  { value: "ROUTE", label: "En colectivo" },
] as const satisfies readonly { value: LocationKind; label: string }[];
