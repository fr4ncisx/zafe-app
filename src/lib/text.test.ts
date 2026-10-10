import { describe, expect, it } from "vitest";

import { buildSlug, listingPath } from "./slug";
import {
  cleanGeneratedTitle,
  compactRelativeTime,
  stripHtml,
  truncate,
} from "./text";

describe("stripHtml", () => {
  it("keeps plain text untouched", () => {
    expect(stripHtml("Cartera de cuero marrón")).toBe("Cartera de cuero marrón");
  });

  it("removes tags", () => {
    expect(stripHtml("<b>Perdí</b> mi <i>gato</i>")).toBe("Perdí mi gato");
  });

  it("removes script blocks with their content", () => {
    expect(stripHtml("Hola<script>alert(1)</script> Chau")).toBe("Hola Chau");
  });

  it("removes style blocks with their content", () => {
    expect(stripHtml("Hola<style>body{display:none}</style> Chau")).toBe(
      "Hola Chau",
    );
  });

  it("drops surviving angle brackets", () => {
    expect(stripHtml("5 < 10 y 10 > 5")).toBe("5 10 y 10 5");
  });

  it("resolves named and numeric entities", () => {
    expect(stripHtml("perro &amp; gato")).toBe("perro & gato");
    expect(stripHtml("&#39;entre&#39;")).toBe("'entre'");
    expect(stripHtml("&#x27;entre&#x27;")).toBe("'entre'");
  });

  it("replaces unknown entities with a space", () => {
    expect(stripHtml("a&unknown;b")).toBe("a b");
  });

  it("collapses whitespace", () => {
    expect(stripHtml("  hola \n\t  mundo  ")).toBe("hola mundo");
  });

  it("strips zero width and bidirectional marks", () => {
    expect(stripHtml("per\u200Bdo\u202E")).toBe("perdo");
  });

  it("never returns markup after stripping", () => {
    const attacks = [
      '<img src=x onerror="alert(1)">',
      '<svg/onload=alert(1)>',
      '<iframe src="javascript:alert(1)"></iframe>',
      '"><script>alert(1)</script>',
      "<a href='javascript:alert(1)'>click</a>",
    ];

    for (const attack of attacks) {
      expect(stripHtml(attack)).not.toMatch(/[<>]/);
    }
  });

  it("keeps accents and nandú", () => {
    expect(stripHtml("El nandú de Ángel")).toBe("El nandú de Ángel");
  });
});

describe("truncate", () => {
  it("leaves short text alone", () => {
    expect(truncate("corto", 20)).toBe("corto");
  });

  describe("cleanGeneratedTitle", () => {
    it("removes generated hexadecimal suffixes", () => {
      expect(cleanGeneratedTitle("Bicicleta roja 0079754c")).toBe("Bicicleta roja");
    });

    it("keeps ordinary title text", () => {
      expect(cleanGeneratedTitle("Patente AB 123 CD")).toBe("Patente AB 123 CD");
    });
  });

  it("cuts on a word boundary", () => {
    expect(truncate("perdi mi cartera en la plaza", 14)).toBe("perdi mi…");
  });

  it("cuts hard when there is no space", () => {
    expect(truncate("abcdefghijklmnop", 5)).toBe("abcde…");
  });
});

describe("buildSlug", () => {
  it("builds an ascii slug from a spanish title", () => {
    expect(buildSlug("Perdí mi gato en Ángel")).toBe("perdi-mi-gato-en-angel");
  });

  it("lowercases and hyphenates", () => {
    expect(buildSlug("GATO  Perdido!!")).toBe("gato-perdido");
  });

  it("removes accents and punctuation", () => {
    expect(buildSlug("Ñandú, ¿dónde? (urgente)")).toBe("nandu-donde-urgente");
  });

  it("never starts or ends with a hyphen", () => {
    expect(buildSlug("  ...hola...  ")).toBe("hola");
  });

  it("falls back when there is nothing usable", () => {
    expect(buildSlug("???")).toBe("aviso");
    expect(buildSlug("   ")).toBe("aviso");
  });

  it("caps the length and trims the trailing hyphen", () => {
    const slug = buildSlug(`${"palabra ".repeat(20)}final`);

    expect(slug.length).toBeLessThanOrEqual(80);
    expect(slug.endsWith("-")).toBe(false);
  });

  it("strips markup before slugging", () => {
    expect(buildSlug("<b>Gato</b> perdido")).toBe("gato-perdido");
  });

  it("builds the canonical listing path", () => {
    expect(listingPath("0f1a2b3c-4d5e-6f70-8192-a3b4c5d6e7f8", "Gato perdido")).toBe(
      "/post/0f1a2b3c-4d5e-6f70-8192-a3b4c5d6e7f8/gato-perdido",
    );
  });
});

describe("compactRelativeTime", () => {
  const base = new Date("2026-10-08T12:00:00.000Z");

  it("handles moments under one minute", () => {
    expect(compactRelativeTime("2026-10-08T11:59:50.000Z", base)).toBe("Hace un rato");
    expect(compactRelativeTime("2026-10-08T11:59:01.000Z", base)).toBe("Hace un rato");
    expect(compactRelativeTime("2026-10-08T12:00:00.000Z", base)).toBe("Hace un rato");
  });

  it("handles minutes", () => {
    expect(compactRelativeTime("2026-10-08T11:59:00.000Z", base)).toBe("1m");
    expect(compactRelativeTime("2026-10-08T11:45:00.000Z", base)).toBe("15m");
    expect(compactRelativeTime("2026-10-08T11:01:00.000Z", base)).toBe("59m");
  });

  it("handles hours", () => {
    expect(compactRelativeTime("2026-10-08T11:00:00.000Z", base)).toBe("1h");
    expect(compactRelativeTime("2026-10-08T06:00:00.000Z", base)).toBe("6h");
    expect(compactRelativeTime("2026-10-07T13:00:00.000Z", base)).toBe("23h");
  });

  it("handles days", () => {
    expect(compactRelativeTime("2026-10-07T12:00:00.000Z", base)).toBe("1d");
    expect(compactRelativeTime("2026-09-24T12:00:00.000Z", base)).toBe("14d");
  });

  it("accepts a Date object", () => {
    const past = new Date("2026-10-08T11:58:00.000Z");
    expect(compactRelativeTime(past, base)).toBe("2m");
  });

  it("handles invalid dates safely", () => {
    expect(compactRelativeTime("invalid-date", base)).toBe("Hace un rato");
  });

  it("clamps future dates to Hace un rato", () => {
    expect(compactRelativeTime("2026-10-08T12:05:00.000Z", base)).toBe("Hace un rato");
  });
});
