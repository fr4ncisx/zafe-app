import { describe, expect, it } from "vitest";

import { LOCATION_KIND_OPTIONS, LOCATION_KINDS } from "./listing-location";

describe("listing location options", () => {
  it("provides the same compact labels for publishing and filtering", () => {
    expect(LOCATION_KIND_OPTIONS).toEqual([
      { value: "POINT", label: "Punto exacto" },
      { value: "AREA", label: "Rango aproximado" },
      { value: "ROUTE", label: "En colectivo" },
    ]);
    expect(LOCATION_KIND_OPTIONS.map(({ value }) => value)).toEqual(LOCATION_KINDS);
  });
});
