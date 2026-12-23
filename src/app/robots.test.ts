import { afterEach, describe, expect, it } from "vitest";

import robots from "./robots";

describe("robots", () => {
  const originalAppEnv = process.env.APP_ENV;
  const originalPublicAppEnv = process.env.NEXT_PUBLIC_APP_ENV;

  afterEach(() => {
    if (originalAppEnv === undefined) {
      delete process.env.APP_ENV;
    } else {
      process.env.APP_ENV = originalAppEnv;
    }
    if (originalPublicAppEnv === undefined) {
      delete process.env.NEXT_PUBLIC_APP_ENV;
    } else {
      process.env.NEXT_PUBLIC_APP_ENV = originalPublicAppEnv;
    }
  });

  it("blocks all crawlers in staging", () => {
    process.env.APP_ENV = "staging";

    expect(robots()).toEqual({
      rules: [{ userAgent: "*", disallow: "/" }],
    });
  });

  it("allows indexing public pages in production", () => {
    process.env.APP_ENV = "production";

    const result = robots();
    expect(result.rules).toEqual([
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/admin/"],
      },
    ]);
    expect(result.sitemap).toMatch(/\/sitemap\.xml$/);
  });
});
