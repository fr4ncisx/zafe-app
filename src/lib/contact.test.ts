import { describe, expect, it } from "vitest";

import {
  instagramSchema,
  instagramUrl,
  sanitizeContact,
  whatsappSchema,
  whatsappUrl,
} from "./contact";

describe("sanitizeContact", () => {
  it("strips at sign and whitespace from instagram handle", () => {
    expect(sanitizeContact("INSTAGRAM", "@pedro_escamas")).toBe("pedro_escamas");
    expect(sanitizeContact("INSTAGRAM", "  @pedro_escamas  ")).toBe("pedro_escamas");
    expect(sanitizeContact("INSTAGRAM", "@@doble_arroba")).toBe("doble_arroba");
  });

  it("extracts handle from full instagram url", () => {
    expect(
      sanitizeContact("INSTAGRAM", "https://instagram.com/pedro_escamas"),
    ).toBe("pedro_escamas");
    expect(
      sanitizeContact("INSTAGRAM", "http://www.instagram.com/pedro_escamas/"),
    ).toBe("pedro_escamas");
  });

  it("preserves alphanumeric characters and dots in instagram handles", () => {
    expect(sanitizeContact("INSTAGRAM", "@pedro.123_ok")).toBe("pedro.123_ok");
  });

  it("removes spaces and hyphens from whatsapp numbers", () => {
    expect(sanitizeContact("WHATSAPP", "342 555 1234")).toBe("3425551234");
    expect(sanitizeContact("WHATSAPP", "+54 9 342 555-1234")).toBe("+5493425551234");
    expect(sanitizeContact("WHATSAPP", "(342) 555-1234")).toBe("3425551234");
  });

  it("trims and normalizes email addresses", () => {
    expect(sanitizeContact("EMAIL", "  Usuario@Dominio.Com  ")).toBe(
      "usuario@dominio.com",
    );
  });
});

describe("instagramSchema", () => {
  it("accepts handle with leading at sign and cleans it", () => {
    const result = instagramSchema.safeParse("@pedro_escamas");
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toBe("pedro_escamas");
    }
  });

  it("accepts handle with numbers and underscores", () => {
    const result = instagramSchema.safeParse("usuario_123");
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toBe("usuario_123");
    }
  });

  it("accepts handle pasted as url", () => {
    const result = instagramSchema.safeParse("https://instagram.com/pedro_escamas");
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toBe("pedro_escamas");
    }
  });

  it("rejects handles with spaces or disallowed symbols", () => {
    expect(instagramSchema.safeParse("pedro escamas").success).toBe(false);
    expect(instagramSchema.safeParse("pedro$escamas").success).toBe(false);
    expect(instagramSchema.safeParse("pedro!").success).toBe(false);
    expect(instagramSchema.safeParse("").success).toBe(false);
    expect(instagramSchema.safeParse("@").success).toBe(false);
  });

  it("rejects handles longer than 30 characters", () => {
    expect(
      instagramSchema.safeParse("a".repeat(31)).success,
    ).toBe(false);
  });
});

describe("whatsappSchema", () => {
  it("accepts number with spaces and cleans it", () => {
    const result = whatsappSchema.safeParse("342 555 1234");
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toBe("3425551234");
    }
  });

  it("accepts international number with plus and hyphens", () => {
    const result = whatsappSchema.safeParse("+54 9 342 555-1234");
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toBe("+5493425551234");
    }
  });

  it("rejects numbers containing letters", () => {
    const result = whatsappSchema.safeParse("342hola123");
    expect(result.success).toBe(false);
  });

  it("rejects numbers shorter than 8 digits", () => {
    const result = whatsappSchema.safeParse("12345");
    expect(result.success).toBe(false);
  });
});

describe("url generators", () => {
  it("builds wa.me url with argentina country code prefix", () => {
    expect(whatsappUrl("3425551234")).toBe("https://wa.me/543425551234");
    expect(whatsappUrl("5493425551234")).toBe("https://wa.me/5493425551234");
  });

  it("builds instagram url without at sign", () => {
    expect(instagramUrl("@pedro_escamas")).toBe("https://instagram.com/pedro_escamas");
    expect(instagramUrl("pedro_escamas")).toBe("https://instagram.com/pedro_escamas");
  });
});
