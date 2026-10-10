import { checkBlacklistedRequest, ipIdentifier, withRateLimit } from "@/lib/guards";
import { badRequest, problemResponse } from "@/lib/problem";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { siteUrl } from "@/lib/site";
import { otpRequestSchema } from "@/validations/auth";

/**
 * Asks Supabase to email a sign in link.
 *
 * The answer is always the same: 202, with a sentence telling the visitor to look
 * at their inbox. Not "we sent it to that address" and not "nobody is registered
 * with that address". The route cannot tell the difference either, because
 * Supabase answers the same way for an address it knows and one it does not, and
 * forwarding that distinction would turn the sign in form into a way of finding
 * out who has an account here.
 */
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const blacklisted = await checkBlacklistedRequest(request);
  if (blacklisted) {
    return blacklisted;
  }

  return withRateLimit(request, "authOtp", ipIdentifier(request, "authOtp"), async () => {
    const body = await request.json().catch(() => null);
    // The same schema the form validates with, so the sentence a visitor reads for
    // a bad address is the one sentence, not two that can drift apart.
    const parsed = otpRequestSchema.safeParse(body);

    if (!parsed.success) {
      return badRequest(parsed.error.issues[0]?.message ?? "Revisá el correo.");
    }

    const supabase = await createSupabaseServerClient();

    /*
      PKCE, and the reason is in `client.ts`: the verifier has to survive until the
      link comes back. `createServerClient` writes it into a cookie here, and
      `/auth/callback` reads it from there. Without PKCE the link would answer
      with tokens in the url fragment instead of a code, and the session would
      have to be built by script in the browser.

      `shouldCreateUser` is what makes this a sign up as well as a sign in. There
      is no separate registration form, and a person who mistypes their address
      gets a working session the first time instead of being told they do not
      exist.
    */
    const callbackPath = parsed.data.next
      ? `/auth/callback?next=${encodeURIComponent(parsed.data.next)}`
      : "/auth/callback";

    const { error } = await supabase.auth.signInWithOtp({
      email: parsed.data.email,
      options: {
        emailRedirectTo: new URL(callbackPath, siteUrl).toString(),
        shouldCreateUser: true,
      },
    });

    if (error) {
      // Supabase's own limit, or a configuration mistake. Both are worth a log and
      // neither is worth a sentence that tells a stranger which one it was.
      console.warn("auth.otp.failed", { message: error.message });
    }

    return Response.json(
      {
        ok: true,
        message: "Si esa dirección tiene cuenta, te llega un enlace para entrar.",
      },
      // Never cached: a stale answer here would mean a visitor waits for an email
      // that nobody is going to send.
      { status: 202, headers: { "cache-control": "no-store" } },
    );
  });
}

/** Nothing to do here, but a stray GET should not look like a working route. */
export async function GET() {
  return problemResponse({
    status: 405,
    title: "Método incorrecto",
    detail: "Este recurso acepta POST.",
  });
}