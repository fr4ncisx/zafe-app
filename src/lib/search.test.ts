import { describe, expect, it } from "vitest";

import {
  buildSearchTerms,
  foldForSearch,
  isSearchable,
  listingSearchText,
  sanitizeSearchTerm,
} from "./search";

describe("sanitizeSearchTerm", () => {
  it("keeps a normal search", () => {
    expect(sanitizeSearchTerm("cartera de cuero")).toBe("cartera de cuero");
  });

  it("removes the percent wildcard", () => {
    expect(sanitizeSearchTerm("50%")).toBe("50");
  });

  it("removes the underscore wildcard", () => {
    expect(sanitizeSearchTerm("perdi_mi_gato")).toBe("perdimigato");
  });

  it("removes the escape character", () => {
    expect(sanitizeSearchTerm("100\\%")).toBe("100");
  });

  it("collapses the whitespace a stripped wildcard leaves behind", () => {
    expect(sanitizeSearchTerm("50 % descuento")).toBe("50 descuento");
  });

  it("keeps accented characters", () => {
    expect(sanitizeSearchTerm("nandú")).toBe("nandú");
  });

  it("trims and caps the length", () => {
    expect(sanitizeSearchTerm(`   ${"a".repeat(200)}   `)).toHaveLength(120);
  });

  it("returns an empty string for input with only wildcards", () => {
    expect(sanitizeSearchTerm("%%%")).toBe("");
  });

  it("keeps quotes harmless because the query is parameterized", () => {
    // The value reaches Postgres as a bind parameter, so quotes carry no
    // meaning here. Only the LIKE wildcards have to go.
    const cleaned = sanitizeSearchTerm("'; DROP TABLE listings; --");

    expect(cleaned).toContain("DROP TABLE listings");
  });
});

describe("isSearchable", () => {
  it("accepts a non empty term", () => {
    expect(isSearchable("gato")).toBe(true);
  });

  it("rejects undefined and empty terms", () => {
    expect(isSearchable(undefined)).toBe(false);
    expect(isSearchable("")).toBe(false);
  });
});

describe("foldForSearch", () => {
  it("removes the accents a phone keyboard leaves out", () => {
    expect(foldForSearch("Cámara")).toBe("camara");
    expect(foldForSearch("PERDÍ")).toBe("perdi");
    expect(foldForSearch("ñandú")).toBe("nandu");
  });

  it("lowercases", () => {
    expect(foldForSearch("GATO")).toBe("gato");
  });

  it("keeps the letters of the Spanish alphabet", () => {
    expect(foldForSearch("áéíóúüñç")).toBe("aeiouunc");
  });

  it("folds the same way whatever the case of the accents", () => {
    expect(foldForSearch("É")).toBe(foldForSearch("é"));
  });
});

describe("buildSearchTerms", () => {
  it("returns nothing when there is no query", () => {
    expect(buildSearchTerms(undefined)).toEqual([]);
    expect(buildSearchTerms("")).toEqual([]);
  });

  it("returns nothing when the query is only wildcards", () => {
    expect(buildSearchTerms("%%%")).toEqual([]);
    expect(buildSearchTerms("   ")).toEqual([]);
  });

  it("folds the accents on the way in", () => {
    expect(buildSearchTerms("Cámara")).toEqual(["camara"]);
    expect(buildSearchTerms("NANDÚ")).toEqual(["nandu"]);
  });

  it("splits a phrase into the words to match", () => {
    expect(buildSearchTerms("gato naranja")).toEqual(["gato", "naranja"]);
  });

  it("keeps the order of the words, because every one has to match", () => {
    expect(buildSearchTerms("naranja gato")).toEqual(["naranja", "gato"]);
  });

  it("drops repeated words", () => {
    expect(buildSearchTerms("gato GATO gato")).toEqual(["gato"]);
  });

  it("strips the wildcards before splitting", () => {
    expect(buildSearchTerms("50% g_a_to")).toEqual(["50", "gato"]);
  });

  it("caps a very long word", () => {
    const [term] = buildSearchTerms("a".repeat(200));

    expect(term).toHaveLength(40);
  });

  it("caps how many words one query can ask for", () => {
    const query = Array.from({ length: 20 }, (_, index) => `t${index}`).join(" ");

    expect(buildSearchTerms(query)).toHaveLength(6);
  });
});

describe("listingSearchText", () => {
  it("joins the three fields a visitor can search", () => {
    const text = listingSearchText({
      title: "Cámara Canon",
      description: "Con su funda de tela.",
      locationLabel: "Centro, Santa Fe",
    });

    expect(text).toContain("camara canon");
    expect(text).toContain("funda de tela");
    expect(text).toContain("centro, santa fe");
  });

  it("never keeps an accent, so both sides of the comparison agree", () => {
    const text = listingSearchText({
      title: "Perdí un águila",
      description: "Está en el parque Nacional",
      locationLabel: "Av. San Martín",
    });

    expect(text).not.toMatch(/\p{Diacritic}/u);
    expect(text).toContain("perdi un aguila");
    expect(text).toContain("san martin");
  });
});
