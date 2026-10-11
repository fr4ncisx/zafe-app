import { describe, expect, it } from "vitest";

import {
  normalizeTerm,
  readListing,
  scoreTerms,
  suggestCategory,
  suggestTags,
  tokenize,
} from "./tagger";

const notice = (title: string, description = "", locationLabel = "") => ({
  title,
  description,
  locationLabel,
});

describe("normalizeTerm", () => {
  it("folds a plural onto its singular", () => {
    expect(normalizeTerm("llaves")).toBe("llave");
    expect(normalizeTerm("gatos")).toBe("gato");
    expect(normalizeTerm("mochilas")).toBe("mochila");
  });

  it("keeps a word that only looks plural", () => {
    expect(normalizeTerm("gato")).toBe("gato");
    expect(normalizeTerm("dientes")).toBe("diente");
    expect(normalizeTerm("cass")).toBe("cass");
  });

  it("leaves a short word alone rather than making it shorter", () => {
    expect(normalizeTerm("gato")).toHaveLength(4);
    expect(normalizeTerm("pan")).toBe("pan");
  });
});

describe("tokenize", () => {
  it("keeps the words that name a thing", () => {
    expect(tokenize("Perdí mis llaves en el parque")).toEqual(["llave", "parque"]);
  });

  it("drops the Spanish function words", () => {
    const terms = tokenize("El de la calle con una para que no se");

    expect(terms).toEqual([]);
  });

  it("drops the verbs people use to report a loss", () => {
    // Without this "perdi" would outrank the thing that was actually lost.
    expect(tokenize("Perdí el paraguas")).toEqual(["paragua"]);
    expect(tokenize("Encontré una billetera en la vereda")).toEqual(["billetera", "vereda"]);
  });

  it("drops numbers and very short fragments", () => {
    expect(tokenize("Llave 1234 a b")).toEqual(["llave"]);
  });

  it("caps an absurdly long pasted word", () => {
    expect(tokenize("a".repeat(80))).toEqual([]);
  });

  it("folds accents, so a phone keyboard finds the same terms", () => {
    expect(tokenize("Cámara y GAFAS")).toEqual(["camara", "gafa"]);
  });

  it("drops keyboard mashing and gibberish", () => {
    expect(tokenize("sasdas y dsadasd")).toEqual([]);
    expect(tokenize("asdfghjkl zxcvbnm")).toEqual([]);
  });

  it("drops calendar months and filler interaction words", () => {
    expect(tokenize("Perdí en enero por favor")).toEqual([]);
    expect(tokenize("Publicado en febrero con recompensa")).toEqual([]);
  });
});

describe("scoreTerms", () => {
  it("weighs a mention in the title above one in the description", () => {
    const scored = scoreTerms(notice("Cartera perdida", "También encontré una gafa."));

    expect(scored[0]).toEqual({ term: "cartera", score: 3 });
    expect(scored.map((entry) => entry.term)).toContain("gafa");
  });

  it("counts repeated mentions", () => {
    const scored = scoreTerms(notice("Gato", "El gato se pierde. El gato no aparece."));

    // One mention in the title plus two in the description.
    expect(scored[0]).toEqual({ term: "gato", score: 5 });
  });

  it("prefers the thing over the place when both weigh the same", () => {
    const [best] = scoreTerms(notice("Perdí mis llaves en el parque"));

    expect(best.term).toBe("llave");
  });
});

describe("suggestCategory", () => {
  it("reads the category out of the title", () => {
    expect(suggestCategory(notice("Perdí mis llaves en el parque"))).toBe("llave");
  });

  it("reads a category out of the text without being told the vocabulary", () => {
    // Nothing here appears anywhere in the code, which is the point: the
    // vocabulary is discovered from what people write.
    expect(suggestCategory(notice("Extravié un mondadientes", ""))).toBe("mondadiente");
    expect(suggestCategory(notice("Perdí el extractor de aroma", ""))).toBe("extractor");
  });

  it("does not mistake a color or a location for the object", () => {
    expect(suggestCategory(notice("Mochila azul en la terminal"))).toBe("mochila");
  });

  it("returns null when nothing stands out", () => {
    expect(suggestCategory(notice("Cosa", ""))).toBeNull();
    expect(suggestCategory(notice("Aviso", "Sin detalles."))).toBeNull();
  });

  it("refuses a word that only appears once in a long description", () => {
    const long =
      "Salí temprano de la casa y no me di cuenta de que lo había dejado atrás en la vereda de al lado del kiosco";

    expect(suggestCategory(notice("Aviso", long))).toBeNull();
  });

  it("does not infer a category from the description when the title is generic", () => {
    expect(suggestCategory(notice("Aviso", "Perdí una bicicleta azul."))).toBeNull();
  });
});

describe("suggestTags", () => {
  it("leaves the category out, because repeating it is noise", () => {
    const tags = suggestTags(notice("Cartera perdida", "Estaba en la plaza."));

    expect(tags).not.toContain("cartera");
    expect(tags).not.toContain("plaza");
  });

  it("returns at most five terms", () => {
    const tags = suggestTags(
      notice("Aviso", "llave perro gato birdle reperro termostato agenda correa"),
    );

    expect(tags.length).toBeLessThanOrEqual(5);
  });

  it("returns nothing when the notice says nothing", () => {
    expect(suggestTags(notice("Aviso", "Sin detalles."))).toEqual([]);
  });

  it("keeps location words out of categories and tags while retaining item details", () => {
    expect(
      readListing(
        notice(
          "Mochila azul en Parque Federal",
          "La vi por Bulevar Gálvez y tenía un termo.",
          "Parque Federal • Bulevar Gálvez",
        ),
      ),
    ).toEqual({ category: "mochila", tags: ["azul", "termo"] });
  });
});

describe("readListing", () => {
  it("answers both questions consistently", () => {
    expect(readListing(notice("Mochila azul perdida", "En la terminal."))).toEqual({
      category: "mochila",
      tags: ["azul"],
    });
  });
});
