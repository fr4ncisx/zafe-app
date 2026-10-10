import { describe, expect, it } from "vitest";

import {
  createListingSchema,
  geocodeQuerySchema,
  listingIdSchema,
  presignUploadSchema,
  SANTA_FE_BOUNDS,
} from "./listing";

const validListing = {
  type: "LOST",
  category: "PET",
  title: "Gato naranja perdido",
  description: "Se escapó el lunes por la mañana del barrio centro.",
  locationLabel: "Centro, Santa Fe",
  locationKind: "POINT",
  lat: -31.6333,
  lng: -60.7,
  contact: "3415551234",
  contactKind: "WHATSAPP",
  photoKey: "2026/10/0f1a2b3c-4d5e-6f70-8192-a3b4c5d6e7f8.jpg",
  photoContentType: "image/jpeg",
} as const;

describe("createListingSchema", () => {
  it("accepts a complete point listing", () => {
    const parsed = createListingSchema.parse(validListing);

    expect(parsed.title).toBe("Gato naranja perdido");
    expect(parsed.locationKind).toBe("POINT");
  });

  it("strips markup from every text field", () => {
    const parsed = createListingSchema.parse({
      ...validListing,
      title: "<b>Gato</b> naranja",
      description: "<script>alert(1)</script>Se escapó el lunes.",
    });

    expect(parsed.title).toBe("Gato naranja");
    expect(parsed.description).toBe("Se escapó el lunes.");
  });

  it("rejects a title that is only markup", () => {
    expect(() =>
      createListingSchema.parse({ ...validListing, title: "<b></b>  " }),
    ).toThrow();
  });

  it("rejects unknown enum values", () => {
    expect(() =>
      createListingSchema.parse({ ...validListing, type: "STOLEN" }),
    ).toThrow();
  });

  it("rejects titles or descriptions with explicit prohibited text", () => {
    expect(() =>
      createListingSchema.parse({ ...validListing, title: "Se la garcharon" }),
    ).toThrow(/no permitido/);
    expect(() =>
      createListingSchema.parse({ ...validListing, title: "Una mujer en gomas" }),
    ).toThrow(/no permitido/);
    expect(() =>
      createListingSchema.parse({ ...validListing, description: "Video porno explícito" }),
    ).toThrow(/no permitido/);
  });

  it("rejects coordinates outside Santa Fe", () => {
    expect(() =>
      createListingSchema.parse({ ...validListing, lat: -34.6, lng: -58.38 }),
    ).toThrow();
  });

  it("accepts the metro area bounds", () => {
    expect(SANTA_FE_BOUNDS.minLat).toBeLessThan(-31.66);
    expect(SANTA_FE_BOUNDS.minLng).toBeLessThan(-60.78);

    const parsed = createListingSchema.parse({
      ...validListing,
      lat: -31.657,
      lng: -60.782,
    });

    expect(parsed.lat).toBe(-31.657);
  });

  it("accepts coordinates in Parana and Los Zapallos", () => {
    const paranaListing = createListingSchema.parse({
      ...validListing,
      locationLabel: "Peatonal San Martín, Paraná",
      lat: -31.733,
      lng: -60.529,
    });
    expect(paranaListing.lat).toBe(-31.733);

    const zapallosListing = createListingSchema.parse({
      ...validListing,
      locationLabel: "Ruta 1 km 26, Los Zapallos",
      lat: -31.455,
      lng: -60.485,
    });
    expect(zapallosListing.lat).toBe(-31.455);
  });

  it("rejects coordinates placed in uninhabitable water bodies", () => {
    expect(() =>
      createListingSchema.parse({
        ...validListing,
        lat: -31.615,
        lng: -60.67,
      }),
    ).toThrow(/agua o no habitable/i);

    expect(() =>
      createListingSchema.parse({
        ...validListing,
        lat: -31.7,
        lng: -60.59,
      }),
    ).toThrow(/agua o no habitable/i);
  });

  it("permits water coordinates when locationKind is ROUTE", () => {
    const routeListing = createListingSchema.parse({
      ...validListing,
      locationKind: "ROUTE",
      lat: -31.7,
      lng: -60.59,
      line: [
        [-60.7, -31.64],
        [-60.59, -31.7],
        [-60.52, -31.73],
      ],
      routeId: "linea-fluviales",
    });
    expect(routeListing.locationKind).toBe("ROUTE");
  });

  it("requires a radius for an area", () => {
    expect(() =>
      createListingSchema.parse({ ...validListing, locationKind: "AREA" }),
    ).toThrow(/radio/i);
  });

  it("accepts an area with a radius", () => {
    const parsed = createListingSchema.parse({
      ...validListing,
      locationKind: "AREA",
      radiusM: 600,
    });

    expect(parsed.radiusM).toBe(600);
  });

  it("rejects an absurd radius", () => {
    expect(() =>
      createListingSchema.parse({
        ...validListing,
        locationKind: "AREA",
        radiusM: 90_000,
      }),
    ).toThrow();
  });

  it("requires a routeId for a bus line listing", () => {
    expect(() =>
      createListingSchema.parse({ ...validListing, locationKind: "ROUTE" }),
    ).toThrow(/línea de colectivo/i);
  });

  it("accepts a route with routeId and centroid without vector line", () => {
    const parsed = createListingSchema.parse({
      ...validListing,
      locationKind: "ROUTE",
      routeId: "linea-1",
    });

    expect(parsed.locationKind).toBe("ROUTE");
    expect(parsed.routeId).toBe("linea-1");
  });

  it("rejects routeId on a point listing", () => {
    expect(() =>
      createListingSchema.parse({
        ...validListing,
        locationKind: "POINT",
        routeId: "linea-1",
      }),
    ).toThrow();
  });

  it("rejects a line on a point listing", () => {
    expect(() =>
      createListingSchema.parse({
        ...validListing,
        line: [
          [-60.7, -31.6333],
          [-60.75, -31.64],
        ],
      }),
    ).toThrow();
  });

  it("rejects a photo key that was not produced by the presign route", () => {
    expect(() =>
      createListingSchema.parse({ ...validListing, photoKey: "../../etc/passwd" }),
    ).toThrow();

    expect(() =>
      createListingSchema.parse({ ...validListing, photoKey: "2026/10/x.jpg" }),
    ).toThrow();
  });

  it("rejects a photo type outside the allowlist", () => {
    expect(() =>
      createListingSchema.parse({
        ...validListing,
        photoContentType: "image/svg+xml",
      }),
    ).toThrow();
  });

  it("requires a usable contact", () => {
    expect(() =>
      createListingSchema.parse({ ...validListing, contact: "   " }),
    ).toThrow();
  });

  it("refuses a handle in the whatsapp box, in the field that is wrong", () => {
    /*
      The mistake this names is the common one: a phone number typed where a
      handle goes, or a sentence where a number goes. The schema answers with the
      shape the application needs, so the message is about the box and not about
      a length.
    */
    const parsed = createListingSchema.safeParse({
      ...validListing,
      contact: "no soy un numero",
    });

    expect(parsed.success).toBe(false);

    if (!parsed.success) {
      expect(parsed.error.issues[0]?.path).toEqual(["contact"]);
      expect(parsed.error.issues[0]?.message).toMatch(/solo el n.mero/);
    }
  });

  it("accepts a handle when instagram is the kind", () => {
    const parsed = createListingSchema.safeParse({
      ...validListing,
      contactKind: "INSTAGRAM",
      contact: "gato.santafe",
    });

    expect(parsed.success).toBe(true);
  });

  it("accepts an address when email is the kind", () => {
    const parsed = createListingSchema.safeParse({
      ...validListing,
      contactKind: "EMAIL",
      contact: "persona@ejemplo.com",
    });

    expect(parsed.success).toBe(true);
  });
});

describe("presignUploadSchema", () => {
  it("accepts an allowed type", () => {
    expect(
      presignUploadSchema.parse({ contentType: "image/webp" }).contentType,
    ).toBe("image/webp");
  });

  it("rejects a type outside the allowlist", () => {
    expect(() =>
      presignUploadSchema.parse({ contentType: "application/pdf" }),
    ).toThrow();
  });

  it("rejects a declared size above the cap", () => {
    expect(() =>
      presignUploadSchema.parse({
        contentType: "image/jpeg",
        sizeBytes: 6 * 1024 * 1024,
      }),
    ).toThrow();
  });
});

describe("geocodeQuerySchema", () => {
  it("accepts a normal address query", () => {
    expect(geocodeQuerySchema.parse({ q: "San Martín 1450" }).q).toBe(
      "San Martín 1450",
    );
  });

  it("rejects short queries", () => {
    expect(() => geocodeQuerySchema.parse({ q: "av" })).toThrow();
  });

  it("rejects characters that have no place in a search", () => {
    expect(() =>
      geocodeQuerySchema.parse({ q: "<script>alert(1)</script>" }),
    ).toThrow();
  });

  it("rejects an over long query", () => {
    expect(() => geocodeQuerySchema.parse({ q: "a".repeat(200) })).toThrow();
  });
});

describe("listingIdSchema", () => {
  it("accepts a uuid", () => {
    expect(
      listingIdSchema.parse("0f1a2b3c-4d5e-6f70-8192-a3b4c5d6e7f8"),
    ).toBe("0f1a2b3c-4d5e-6f70-8192-a3b4c5d6e7f8");
  });

  it("rejects anything else", () => {
    expect(() => listingIdSchema.parse("1 OR 1=1")).toThrow();
    expect(() => listingIdSchema.parse("../../etc/passwd")).toThrow();
  });
});
