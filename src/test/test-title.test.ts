import { describe, expect, it } from "vitest";
import { containsProhibitedText } from "@/lib/text-moderation";
import { makeTestTitle } from "./test-title";

describe("browser fixture titles", () => {
  it("keeps identifiers from accidentally becoming prohibited leetspeak", () => {
    expect(containsProhibitedText("Contacto por whatsapp acab0000")).toBe(true);
    for (const seed of ["acab0000", "73740000", "deadbeef", "01234567", "89abcdef"]) {
      expect(containsProhibitedText(makeTestTitle("Contacto por whatsapp", seed))).toBe(false);
    }
  });

  it("preserves distinct fixture identities", () => {
    const titles = Array.from({ length: 256 }, (_, seed) => makeTestTitle("Aviso ficticio", seed.toString(16).padStart(8, "0")));
    expect(new Set(titles).size).toBe(256);
  });
});
