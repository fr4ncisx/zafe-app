import { z } from "zod";

export const listingTypeSchema = z.enum(["LOST", "FOUND"]);
export const locationKindSchema = z.enum(["POINT", "AREA", "ROUTE"]);
export const listingIdSchema = z.uuid("Identificador inválido");
