import { describe, expect, it } from "vitest";

import { absoluteUrl, defaultPageRobots, pageOpenGraph, siteDescription, siteName } from "./site";

describe("site metadata helpers", () => {
  it("builds absolute URLs and Open Graph payloads", () => {
    expect(absoluteUrl("/publish")).toMatch(/\/publish$/);
    expect(pageOpenGraph({ title: "Aviso", description: "Desc", url: "/post/1" })).toMatchObject({
      siteName,
      title: "Aviso",
      description: "Desc",
    });
    expect(siteDescription.length).toBeGreaterThan(10);
    expect(defaultPageRobots()).toBeDefined();
  });
});
