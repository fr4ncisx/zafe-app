import { z } from "zod";

/**
 * The shared shape of asking for a sign in link.
 *
 * It lives here and not in the route because the form needs the same sentence for
 * the same mistake. A validation message written twice is a validation message
 * that will be written twice differently, and the visitor is the one who sees both.
 */
export const otpRequestSchema = z.object({
  email: z.email("Escribí un correo válido."),
  next: z.string().optional(),
});

export type OtpRequest = z.infer<typeof otpRequestSchema>;
