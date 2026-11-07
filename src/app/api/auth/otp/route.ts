import { checkBlacklistedRequest, ipIdentifier, withRateLimit } from "@/lib/guards";
import { badRequest, problemResponse } from "@/lib/problem";
import { jwtAuthAdapter } from "@/lib/auth/jwt-adapter";
import { createMagicToken } from "@/lib/auth/magic-link";
import { sendMagicLinkEmail } from "@/lib/email";
import { siteUrl } from "@/lib/site";
import { otpRequestSchema } from "@/validations/auth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const blacklisted = await checkBlacklistedRequest(request);
  if (blacklisted) {
    return blacklisted;
  }

  return withRateLimit(request, "authOtp", ipIdentifier(request, "authOtp"), async () => {
    const body = await request.json().catch(() => null);
    const parsed = otpRequestSchema.safeParse(body);

    if (!parsed.success) {
      return badRequest(parsed.error.issues[0]?.message ?? "Revisá el correo.");
    }

    const wantsDevLogin = request.headers.get("x-zafe-dev-login") === "1";
    if (
      wantsDevLogin &&
      (process.env.NODE_ENV !== "production" || process.env.RATE_LIMIT_RELAXED === "1")
    ) {
      await jwtAuthAdapter.issueSession(parsed.data.email);
      return Response.json(
        {
          ok: true,
          devLogin: true,
          message: "Sesión iniciada correctamente (modo desarrollo).",
        },
        { status: 200, headers: { "cache-control": "no-store" } },
      );
    }

    const magicToken = await createMagicToken(parsed.data.email, parsed.data.next);
    const magicLinkUrl = new URL(
      `/auth/callback?magic_token=${encodeURIComponent(magicToken)}`,
      siteUrl,
    ).toString();

    const result = await sendMagicLinkEmail({
      to: parsed.data.email,
      magicLinkUrl,
    });

    if (!result.success) {
      console.warn("auth.otp.failed", { message: result.error });
    }

    return Response.json(
      {
        ok: true,
        message: "Si esa dirección tiene cuenta, te llega un enlace para entrar.",
      },
      { status: 202, headers: { "cache-control": "no-store" } },
    );
  });
}

export async function GET() {
  return problemResponse({
    status: 405,
    title: "Método incorrecto",
    detail: "Este recurso acepta POST.",
  });
}
