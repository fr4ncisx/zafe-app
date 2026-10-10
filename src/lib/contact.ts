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

export function sanitizeContact(
  kind: (typeof CONTACT_KINDS)[number],
  value: string,
): string {
  const trimmed = value.trim();

  if (kind === "INSTAGRAM") {
    return trimmed
      .replace(/^https?:\/\/(www\.)?instagram\.com\//i, "")
      .replace(/\/.*$/, "")
      .replace(/^@+/, "")
      .trim();
  }

  if (kind === "WHATSAPP") {
    return trimmed.replace(/[\s\-_()]/g, "");
  }

  if (kind === "EMAIL") {
    return trimmed.toLowerCase();
  }

  return trimmed;
}

export const whatsappSchema = z
  .string()
  .trim()
  .transform((val) => sanitizeContact("WHATSAPP", val))
  .pipe(
    z
      .string()
      .min(8, "Escribí al menos 8 dígitos para el número de WhatsApp.")
      .max(15, "El número de WhatsApp no puede tener más de 15 dígitos.")
      .regex(/^\+?[0-9]{8,15}$/, "Escribí solo el número, sin letras ni símbolos."),
  );

export const instagramSchema = z
  .string()
  .trim()
  .transform((val) => sanitizeContact("INSTAGRAM", val))
  .pipe(
    z
      .string()
      .min(1, "Escribí el usuario de Instagram.")
      .max(30, "El usuario de Instagram no puede tener más de 30 caracteres.")
      .regex(
        /^[a-zA-Z0-9._]+$/,
        "El usuario de Instagram solo puede tener letras, números, puntos y guiones bajos.",
      ),
  );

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
  WHATSAPP: "342 555 1234",
  INSTAGRAM: "@tu_usuario o tu_usuario",
  EMAIL: "nombre@ejemplo.com",
};

export const CONTACT_LABEL: Record<(typeof CONTACT_KINDS)[number], string> = {
  WHATSAPP: "WhatsApp",
  INSTAGRAM: "Instagram",
  EMAIL: "Correo",
};
