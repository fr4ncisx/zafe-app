import { describe, expect, it } from "vitest";

import { containsProhibitedText } from "./text-moderation";

describe("containsProhibitedText", () => {
  it("rejects explicitly sexual argentine and global terms", () => {
    expect(containsProhibitedText("Se la garcharon")).toBe(true);
    expect(containsProhibitedText("Una mujer en gomas")).toBe(true);
    expect(containsProhibitedText("Video porno grabado")).toBe(true);
    expect(containsProhibitedText("Mostrando las tetas")).toBe(true);
    expect(containsProhibitedText("Chupando pija")).toBe(true);
    expect(containsProhibitedText("Foto en bolas")).toBe(true);
  });

  it("rejects evasive leetspeak and spaced characters", () => {
    expect(containsProhibitedText("p.o.r.n.o")).toBe(true);
    expect(containsProhibitedText("p0rn0")).toBe(true);
    expect(containsProhibitedText("g.a.r.c.h.a.r")).toBe(true);
    expect(containsProhibitedText("g@rch@")).toBe(true);
  });

  it("accepts legitimate loss and found notice descriptions", () => {
    expect(containsProhibitedText("Billetera negra de cuero")).toBe(false);
    expect(containsProhibitedText("Mochila escolar azul")).toBe(false);
    expect(containsProhibitedText("Perro caniche blanco")).toBe(false);
    expect(containsProhibitedText("Llaves con llavero de metal")).toBe(false);
    expect(containsProhibitedText("Gato siamés con collar rojo")).toBe(false);
    expect(containsProhibitedText("Celular Samsung Galaxy A52")).toBe(false);
  });

  it("handles empty and whitespace input safely", () => {
    expect(containsProhibitedText("")).toBe(false);
    expect(containsProhibitedText("   ")).toBe(false);
  });
});
