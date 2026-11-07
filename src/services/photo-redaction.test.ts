import { describe, expect, it } from "vitest";
import { detectSensitiveRegions } from "./photo-redaction";

const line = (text: string, y = 0) => ({ text, box: { x: 10, y, width: 400, height: 24 } });

describe("sensitive photo regions", () => {
  it("hides document identifiers and address but preserves the holder", () => {
    const regions = detectSensitiveRegions([
      line("DOCUMENTO NACIONAL DE IDENTIDAD"), line("JUAN PEREZ", 30),
      line("DNI 12.345.678", 60), line("DOMICILIO: CALLE FICTICIA 123", 90),
      line("TRAMITE 00123456789", 120),
    ]);
    expect(regions.map((r) => r.y)).toEqual([60, 90, 120]);
  });

  it("hides split card digits, expiration and security code", () => {
    expect(detectSensitiveRegions([
      line("TARJETA DE CREDITO"), line("4111 1111 1111 1111", 30),
      line("VENCE 12/29", 60), line("CVV 123", 90),
    ])).toHaveLength(3);
  });

  it("does not redact ordinary object numbers without document context", () => {
    expect(detectSensitiveRegions([line("Bicicleta rodado 26"), line("Modelo 2024")])).toEqual([]);
  });

  it("includes a value on the next line after a sensitive label", () => {
    expect(detectSensitiveRegions([line("DNI"), line("12345678", 30)])).toHaveLength(2);
  });

  it("keeps the holder name visible when an identifier shares the same line", () => {
    const nameBox = { x: 0, y: 30, width: 120, height: 24 };
    const numberBox = { x: 200, y: 30, width: 100, height: 24 };
    const regions = detectSensitiveRegions([line("DNI"), { ...line("JUAN PEREZ 12345678", 30), words: [{ text: "JUAN PEREZ", box: nameBox }, { text: "12345678", box: numberBox }] }]);
    expect(regions).toContainEqual(numberBox);
    expect(regions).not.toContainEqual(nameBox);
  });
});
