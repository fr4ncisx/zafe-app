import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AnimatedCounter } from "./AnimatedCounter";

describe("AnimatedCounter", () => {
  it("announces the final count and keeps the animated value decorative", () => {
    const markup = renderToStaticMarkup(createElement(AnimatedCounter, { value: 100 }));

    expect(markup).toContain('aria-live="polite"');
    expect(markup).toContain('aria-atomic="true"');
    expect(markup).toContain('aria-hidden="true"');
    expect(markup).toContain('data-counter-target="100"');
    expect(markup).toContain(">0</span>");
  });

  it("normalizes invalid counts to zero", () => {
    const markup = renderToStaticMarkup(createElement(AnimatedCounter, { value: Number.NaN }));

    expect(markup).toContain('data-counter-target="0"');
  });
});
