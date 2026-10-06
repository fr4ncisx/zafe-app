import { describe, expect, it } from "vitest";

import { otpRequestSchema } from "@/validations/auth";

describe("otpRequestSchema", () => {
  it("accepts an ordinary address", () => {
    const parsed = otpRequestSchema.safeParse({ email: "persona@ejemplo.com" });

    expect(parsed.success).toBe(true);
  });

  /*
    The route cannot tell whether an address is registered, and neither can this
    schema: it knows the shape of an address, not who has one. Rejecting an
    unknown address here would turn the form into a membership check.
  */
  it("accepts an address that may not exist, because shape is all it checks", () => {
    expect(otpRequestSchema.safeParse({ email: "nadie@ojete.test" }).success).toBe(true);
  });

  it.each([
    ["", "empty"],
    ["esto no es un correo", "words"],
    ["sin-arroba.ejemplo.com", "no at"],
    ["con espacio@ejemplo.com", "space"],
  ])("refuses %s", (email) => {
    const parsed = otpRequestSchema.safeParse({ email });

    expect(parsed.success).toBe(false);
  });

  /*
    The sentence is the product here. It is the same string the route answers with
    and the same one the form shows, because both call this schema, and a
    validation message written twice is a message that drifts.
  */
  it("says what to do, in the words a visitor reads", () => {
    const parsed = otpRequestSchema.safeParse({ email: "nada" });

    expect(parsed.error?.issues[0]?.message).toBe("Escribí un correo válido.");
  });

  it("refuses a body with no address at all", () => {
    expect(otpRequestSchema.safeParse({}).success).toBe(false);
    expect(otpRequestSchema.safeParse(null).success).toBe(false);
  });

  it("ignores extra fields rather than carrying them to the server", () => {
    const parsed = otpRequestSchema.safeParse({
      email: "persona@ejemplo.com",
      role: "admin",
    });

    expect(parsed.success).toBe(true);
    expect(parsed.success && parsed.data).toEqual({ email: "persona@ejemplo.com" });
  });
});
