import { describe, expect, it } from "vitest";

import {
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_NUMBER,
  MAX_PAGE_SIZE,
  listingQuerySchema,
  parseListingQuery,
  toLinkQuery,
} from "./listing-query";

describe("listingQuerySchema", () => {
  it("applies defaults", () => {
    const parsed = listingQuerySchema.parse({});

    expect(parsed.page).toBe(1);
    expect(parsed.limit).toBe(DEFAULT_PAGE_SIZE);
    expect(parsed.includeResolved).toBe(false);
  });

  it.each([
    ["true", true],
    ["false", false],
    ["", false],
  ])("parses includeResolved=%s from a URL query", (value, expected) => {
    expect(listingQuerySchema.parse({ includeResolved: value }).includeResolved).toBe(
      expected,
    );
  });

  it("rejects an unsupported includeResolved value", () => {
    expect(() => listingQuerySchema.parse({ includeResolved: "yes" })).toThrow();
  });

  it("coerces strings from the query string", () => {
    const parsed = listingQuerySchema.parse({ page: "3", limit: "12" });

    expect(parsed.page).toBe(3);
    expect(parsed.limit).toBe(12);
  });

  it("caps the page size", () => {
    expect(() => listingQuerySchema.parse({ limit: "51" })).toThrow();
    expect(listingQuerySchema.parse({ limit: String(MAX_PAGE_SIZE) }).limit).toBe(
      MAX_PAGE_SIZE,
    );
  });

  it("caps the page number", () => {
    expect(() => listingQuerySchema.parse({ page: "100000" })).toThrow();
    expect(
      listingQuerySchema.parse({ page: String(MAX_PAGE_NUMBER) }).page,
    ).toBe(MAX_PAGE_NUMBER);
  });

  it("rejects unknown enum values", () => {
    expect(() => listingQuerySchema.parse({ type: "STOLEN" })).toThrow();
    expect(() => listingQuerySchema.parse({ category: "PERSON" })).toThrow();
    expect(() => listingQuerySchema.parse({ kind: "PLANET" })).toThrow();
  });

  it("reads an empty value as no filter", () => {
    // The filter form submits the radio groups on every search, so "Todos" and
    // "Cualquiera" arrive as `type=` and `category=`.
    const parsed = listingQuerySchema.parse({
      q: "gato",
      type: "",
      category: "",
      kind: "",
    });

    expect(parsed.q).toBe("gato");
    expect(parsed.type).toBeUndefined();
    expect(parsed.category).toBeUndefined();
    expect(parsed.kind).toBeUndefined();
  });

  it("reads an empty value as the default page and size", () => {
    const parsed = listingQuerySchema.parse({ page: "", limit: "" });

    expect(parsed.page).toBe(1);
    expect(parsed.limit).toBe(DEFAULT_PAGE_SIZE);
  });

  it("reads empty dates as no bound", () => {
    const parsed = listingQuerySchema.parse({ from: "", to: "" });

    expect(parsed.from).toBeUndefined();
    expect(parsed.to).toBeUndefined();
  });

  it("rejects an invalid date", () => {
    expect(() => listingQuerySchema.parse({ from: "ayer" })).toThrow();
  });

  it("accepts the date format a date input sends", () => {
    const parsed = listingQuerySchema.parse({ from: "2026-10-01" });

    expect(parsed.from?.toISOString()).toBe("2026-10-01T00:00:00.000Z");
  });

  it("rejects an inverted date range", () => {
    expect(() =>
      listingQuerySchema.parse({ from: "2026-10-10", to: "2026-10-01" }),
    ).toThrow();
  });

  it("accepts an equal date range", () => {
    expect(() =>
      listingQuerySchema.parse({ from: "2026-10-01", to: "2026-10-01" }),
    ).not.toThrow();
  });

  it("caps the search length", () => {
    expect(() => listingQuerySchema.parse({ q: "a".repeat(200) })).toThrow();
  });

  it("defaults to the newest first", () => {
    expect(listingQuerySchema.parse({}).order).toBe("recent");
  });

  it("reads an ordering and refuses anything else", () => {
    expect(listingQuerySchema.parse({ order: "oldest" }).order).toBe("oldest");
    expect(() => listingQuerySchema.parse({ order: "cheapest" })).toThrow();
  });

  it("treats an empty ordering as the default, like every other filter", () => {
    // A form control always submits its value, so an unchecked chip sends this.
    expect(listingQuerySchema.parse({ order: "" }).order).toBe("recent");
  });
});

describe("parseListingQuery", () => {
  it("reads valid values", () => {
    const parsed = parseListingQuery({ q: "gato", type: "LOST", page: "2" });

    expect(parsed.q).toBe("gato");
    expect(parsed.type).toBe("LOST");
    expect(parsed.page).toBe(2);
  });

  it("ignores array values from repeated parameters", () => {
    const parsed = parseListingQuery({ type: ["LOST", "FOUND"] });

    expect(parsed.type).toBeUndefined();
  });

  it("falls back to defaults on junk instead of erroring", () => {
    const parsed = parseListingQuery({ page: "abc", limit: "9999" });

    expect(parsed.page).toBe(1);
    expect(parsed.limit).toBe(DEFAULT_PAGE_SIZE);
  });

  it("keeps the search when the radio groups arrive empty", () => {
    // This is exactly what the home form sends on every search.
    const parsed = parseListingQuery({
      q: "gato",
      type: "",
      category: "",
    });

    expect(parsed.q).toBe("gato");
    expect(parsed.type).toBeUndefined();
    expect(parsed.category).toBeUndefined();
  });
});

describe("toLinkQuery", () => {
  it("keeps only what belongs in a link", () => {
    const parsed = listingQuerySchema.parse({
      q: "gato",
      type: "LOST",
      page: 2,
      from: "2026-10-01",
    });

    const link = toLinkQuery(parsed);

    expect(link.q).toBe("gato");
    expect(link.type).toBe("LOST");
    expect(link.page).toBe(2);
    expect(link.from).toBe("2026-10-01T00:00:00.000Z");
    // The default page size never appears in a url.
    expect(link.limit).toBeUndefined();
  });

  it("keeps a non default page size", () => {
    const parsed = listingQuerySchema.parse({ limit: "5" });

    expect(toLinkQuery(parsed).limit).toBe(5);
  });

  it("keeps a non default ordering and leaves the default out of the url", () => {
    // The default ordering is what almost every visitor sees, so it never travels
    // in a link. A shared url stays short and nothing is lost by not carrying it.
    expect(toLinkQuery(listingQuerySchema.parse({})).order).toBeUndefined();
    expect(toLinkQuery(listingQuerySchema.parse({ order: "oldest" })).order).toBe(
      "oldest",
    );
  });
});
