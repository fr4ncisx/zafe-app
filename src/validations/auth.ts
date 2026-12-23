import { z } from "zod";

export const otpRequestSchema = z.object({
  email: z.email("Escribí un correo válido."),
  next: z.string().optional(),
});
