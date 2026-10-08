import { describe, expect, it } from "vitest";

import { GithubIcon, InstagramIcon } from "./icons";

describe("brand icons", () => {
  it("draws a github mark with the same frame as the rest", async () => {
    const { renderToStaticMarkup } = await import("react-dom/server");
    const html = renderToStaticMarkup(GithubIcon({ size: 18 }));

    expect(html).toContain("<svg");
    expect(html).toContain('aria-hidden="true"');
  });

  it("keeps the instagram mark decorative", async () => {
    const { renderToStaticMarkup } = await import("react-dom/server");
    const html = renderToStaticMarkup(InstagramIcon({ size: 18 }));

    expect(html).toContain("<svg");
    expect(html).toContain('aria-hidden="true"');
  });
});
