import { describe, expect, it } from "vitest";

import { buildPageHref } from "./link-query";

const QUERY = { q: "llave", tags: "cartera", order: "oldest", page: 3 };

describe("buildPageHref", () => {
  it("changes one parameter and keeps the rest", () => {
    expect(buildPageHref("/", QUERY, { page: 1 })).toBe(
      "/?q=llave&tags=cartera&order=oldest",
    );
  });

  it("leaves out a parameter that is empty, absent or the first page", () => {
    expect(buildPageHref("/?type=FOUND", {}, { tags: "", page: 1 })).toBe(
      "/?type=FOUND",
    );
  });

  it("keeps a zero, which is a value and not an absence", () => {
    expect(buildPageHref("/", { page: 0 }, {})).toBe("/?page=0");
  });

  it("overrides rather than appends, so a filter is never applied twice", () => {
    expect(buildPageHref("/", { tags: "llave,gato" }, { tags: "llave" })).toBe(
      "/?tags=llave",
    );
  });

  it("builds a bare path when nothing is left to say", () => {
    expect(buildPageHref("/", { q: "algo", page: 2 }, { q: "", page: 1 })).toBe(
      "/",
    );
  });

  it("encodes a value with characters a url cannot carry raw", () => {
    expect(buildPageHref("/", {}, { q: "llave & moneda" })).toBe(
      "/?q=llave+%26+moneda",
    );
  });
});