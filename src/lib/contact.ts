import { z } from "zod";

/**
 * Where a contact can be reached, and what makes it valid.
 *
 * The value is checked against the shape the application it opens needs, not
 * against a loose string. A WhatsApp contact is digits, because `wa.me` takes a
 * number; an Instagram contact is a handle, because the URL takes a name; an email
 * is an email, because `mailto:` takes an address. Checking each one is what stops
 * a person typing "WhatsApp 341 555 1234" into a field that then builds a broken
 * link out of it.
 */
export const CONTACT_KINDS = ["WHATSAPP", "INSTAGRAM", "EMAIL"] as const;

export const contactKindSchema = z.enum(CONTACT_KINDS);

/** Digits, with an optional country code. No spaces, no dashes, no plus inside. */
export const whatsappSchema = z
  .string()
  .trim()
  .regex(/^\+?[0-9]{8,15}$/, "Escribí solo el número, sin espacios ni guiones.");

/** An Instagram handle, typed without the at sign. */
export const instagramSchema = z
  .string()
  .trim()
  .min(1, "Escribí el usuario de Instagram.")
  .max(30, "Ese usuario es demasiado largo.")
  .regex(/^[a-zA-Z0-9._]+$/, "Un usuario de Instagram lleva letras, números, punto y guion bajo.");

/**
 * Normalises a WhatsApp value to the form `wa.me` wants.
 *
 * The country code is not optional in practice: a number without one opens the
 * wrong conversation or none, and Argentina's is 54. It is added rather than asked
 * for because the person who lost the thing does not know their own number with a
 * country code in front of it, and nobody types a plus when they mean Argentina.
 */
export function whatsappUrl(value: string): string {
  const digits = value.replace(/\D/g, "");

  return `https://wa.me/${digits.startsWith("54") ? digits : `54${digits}`}`;
}

/** The URL that opens Instagram in the app when it is installed. */
export function instagramUrl(value: string): string {
  return `https://instagram.com/${value.replace(/^@/, "")}`;
}

/** A `mailto:` that opens the mail client rather than printing the address. */
export function mailtoUrl(value: string): string {
  return `mailto:${value.trim()}`;
}

/** What the person publishing types into the field, per kind. */
export const CONTACT_PLACEHOLDER: Record<(typeof CONTACT_KINDS)[number], string> = {
  WHATSAPP: "341 555 1234",
  INSTAGRAM: "usuario.sin.arroba",
  EMAIL: "nombre@ejemplo.com",
};

export const CONTACT_LABEL: Record<(typeof CONTACT_KINDS)[number], string> = {
  WHATSAPP: "WhatsApp",
  INSTAGRAM: "Instagram",
  EMAIL: "Correo",
};
