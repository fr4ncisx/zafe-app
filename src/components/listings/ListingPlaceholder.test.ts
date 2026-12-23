import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

import { ListingPlaceholder, placeholderKind } from "./ListingPlaceholder";

describe("placeholderKind", () => {
  it("uses the category to represent common objects", () => {
    expect(placeholderKind("Bicicleta")).toBe("bike");
    expect(placeholderKind("Perro")).toBe("pet");
    expect(placeholderKind("Llaves")).toBe("key");
  });

  it("handles accents and unknown categories", () => {
    expect(placeholderKind("Teléfono")).toBe("phone");
    expect(placeholderKind("Objeto extraño")).toBe("unknown");
  });

  it("uses the neutral fallback when there is no category", () => {
    expect(placeholderKind(null)).toBe("empty");
    expect(placeholderKind("")).toBe("empty");
  });

  it("renders accessible placeholder markup for every category kind", () => {
    for (const category of ["Bicicleta", "Perro", "Llaves", "Teléfono", "Billetera", "Objeto extraño", null]) {
      const html = renderToStaticMarkup(ListingPlaceholder({ category, type: "LOST" }));
      expect(html).toContain("<svg");
    }
  });
});
