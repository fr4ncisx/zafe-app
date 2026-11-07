import { z } from "zod";

import { contactKindSchema, instagramSchema, whatsappSchema } from "@/lib/contact";
import { ALLOWED_IMAGE_TYPES } from "@/lib/image";
import { stripHtml } from "@/lib/text";
import { containsProhibitedText } from "@/lib/text-moderation";

import { METROPOLITAN_BOUNDS, isPointInWaterBody } from "@/lib/geo-zones";

export const SANTA_FE_BOUNDS = METROPOLITAN_BOUNDS;

export const listingTypeSchema = z.enum(["LOST", "FOUND"]);
export const locationKindSchema = z.enum(["POINT", "AREA", "ROUTE"]);
export const photoContentTypeSchema = z.enum(ALLOWED_IMAGE_TYPES);

export const latSchema = z
  .number()
  .min(METROPOLITAN_BOUNDS.minLat, "Coordenada fuera de la región metropolitana")
  .max(METROPOLITAN_BOUNDS.maxLat, "Coordenada fuera de la región metropolitana");

export const lngSchema = z
  .number()
  .min(METROPOLITAN_BOUNDS.minLng, "Coordenada fuera de la región metropolitana")
  .max(METROPOLITAN_BOUNDS.maxLng, "Coordenada fuera de la región metropolitana");

function plainText(min: number, max: number, label: string) {
  return z
    .string()
    .transform(stripHtml)
    .pipe(
      z
        .string()
        .min(min, `${label} es muy corto`)
        .max(max, `${label} es muy largo`)
        .refine(
          (val) => !containsProhibitedText(val),
          `${label} contiene vocabulario o contenido no permitido`,
        ),
    );
}

export const coordinateSchema = z.object({ lat: latSchema, lng: lngSchema });

/** Polyline as `[lng, lat]` pairs, the order PostGIS and GeoJSON use. */
export const linePointSchema = z.tuple([lngSchema, latSchema]);

export const createListingSchema = z
  .object({
    type: listingTypeSchema,
    
    title: plainText(4, 120, "El título"),
    description: plainText(4, 2000, "La descripción"),
    locationLabel: plainText(3, 160, "La ubicación"),
    locationKind: locationKindSchema,

    lat: latSchema,
    lng: lngSchema,

    /** Required when `locationKind` is `AREA`. */
    radiusM: z
      .number()
      .int("El radio debe ser un número entero")
      .min(50, "El radio mínimo es 50 metros")
      .max(50_000, "El radio máximo es 50 km")
      .optional(),

    line: z.array(linePointSchema).optional(),
    routeId: z.string().max(60).optional(),

    contact: plainText(1, 120, "El contacto"),

    /*
      The contact is checked against the shape of the application it opens.

      One loose string meant the person typed "WhatsApp 341 555 1234" and the
      reader got that sentence back and typed the number into another app by hand.
      Two people doing the same thing badly, with a number formatted for a human
      sitting in a field that wants a number.
    */
    contactKind: contactKindSchema,

    /*
    Optional, and both halves of it.

    A licence plate, a document or a set of keys on a ring is a notice without a
    picture, and the form used to refuse to publish it at all. When there is a
    key the content type travels with it, because a key without one would be a
    file the server cannot re-encode; when there is no key there is nothing to
    type, so sending one anyway is a request with a field that means nothing.
  */
    photoKey: z
      .string()
      .regex(
        /^\d{4}\/\d{2}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|avif)$/,
        "La foto no corresponde a una subida válida",
      )
      .optional(),
    photoContentType: photoContentTypeSchema.optional(),
    photoReceipt: z.string().max(4096).optional(),
  })
  .superRefine((value, ctx) => {
    /*
      The contact is validated against the kind that was chosen, so the mistake is
      named in the field the person is looking at. A wrong shape is almost always a
      wrong kind: a phone number typed into the Instagram box is a handle with
      spaces in it, and the sentence that helps is about the box, not about
      lengths.
    */
    if (value.contactKind === "WHATSAPP" && !whatsappSchema.safeParse(value.contact).success) {
      ctx.addIssue({
        code: "custom",
        path: ["contact"],
        message: whatsappSchema.safeParse(value.contact).error?.issues[0]?.message ?? "",
      });
    }

    if (value.contactKind === "INSTAGRAM" && !instagramSchema.safeParse(value.contact).success) {
      ctx.addIssue({
        code: "custom",
        path: ["contact"],
        message: instagramSchema.safeParse(value.contact).error?.issues[0]?.message ?? "",
      });
    }

    if (value.contactKind === "EMAIL" && !z.email().safeParse(value.contact).success) {
      ctx.addIssue({
        code: "custom",
        path: ["contact"],
        message: "Escribí un correo válido.",
      });
    }

    /*
      A key with no type is rejected rather than defaulted. Guessing "image/jpeg"
      would let a caller store an AVIF under a JPEG name, and the re-encode would
      then read it as a JPEG and fail on bytes nobody expected.
    */
    if (value.photoKey && !value.photoContentType) {
      ctx.addIssue({
        code: "custom",
        path: ["photoContentType"],
        message: "La foto necesita su tipo.",
      });
    }

    if (value.locationKind === "AREA" && value.radiusM === undefined) {
      ctx.addIssue({
        code: "custom",
        path: ["radiusM"],
        message: "Indicá el radio de la zona",
      });
    }

    if (value.locationKind === "ROUTE" && !value.routeId) {
      ctx.addIssue({
        code: "custom",
        path: ["routeId"],
        message: "Elegí la línea de colectivo",
      });
    }

    if (value.locationKind !== "ROUTE" && value.routeId) {
      ctx.addIssue({
        code: "custom",
        path: ["routeId"],
        message: "La línea solo aplica a avisos de colectivo",
      });
    }

    if (value.locationKind !== "ROUTE" && value.line && value.line.length > 0) {
      ctx.addIssue({
        code: "custom",
        path: ["line"],
        message: "La línea solo aplica a avisos de colectivo",
      });
    }

    if (value.locationKind !== "ROUTE" && isPointInWaterBody(value.lat, value.lng)) {
      ctx.addIssue({
        code: "custom",
        path: ["lat"],
        message:
          "La ubicación seleccionada está en una zona de agua o no habitable (río, laguna o bañado). Por favor, marcá el punto sobre tierra firme.",
      });
    }
  });

export type CreateListingInput = z.infer<typeof createListingSchema>;

/** Body of `POST /api/uploads/presign`. */
export const presignUploadSchema = z.object({
  contentType: photoContentTypeSchema,
  /** Declared size, checked against the cap before signing. */
  sizeBytes: z
    .number()
    .int()
    .positive()
    .max(5 * 1024 * 1024, "La foto supera el máximo de 5 MB")
    .optional(),
});

export type PresignUploadInput = z.infer<typeof presignUploadSchema>;

/** Query of `GET /api/geocode`. */
export const geocodeQuerySchema = z
  .object({
    q: z
      .string()
      .trim()
      .min(3, "Escribí al menos 3 caracteres")
      .max(120, "La búsqueda es demasiado larga")
      .regex(/^[\p{L}\p{N}\s.,'-]+$/u, "La búsqueda tiene caracteres inválidos")
      .optional(),
    lat: latSchema.optional(),
    lng: lngSchema.optional(),
  })
  .refine(
    (data) => Boolean(data.q || (data.lat !== undefined && data.lng !== undefined)),
    "Escribí una dirección o indicá coordenadas.",
  );

/** Path parameter shared by every listing route. */
export const listingIdSchema = z.string().uuid("Identificador inválido");

/**
 * Why a notice was closed, sent when one is resolved.
 *
 * Two values and not a free text field, because the site counts one of them and a
 * sentence anybody writes cannot be counted honestly. `UNKNOWN` is what a client
 * that does not ask, such as an old bookmarked request, is treated as: not a
 * recovery, and not a surrender either.
 */
export const resolveReasonSchema = z.enum(["RECOVERED", "GAVE_UP", "UNKNOWN"]);
