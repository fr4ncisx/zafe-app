import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { isRequestBlacklisted } from "@/lib/blacklist";
import { jwtAuthAdapter } from "@/lib/auth/jwt-adapter";
import { consumeMagicToken } from "@/lib/auth/magic-link";
import { verifyJwtPayload } from "@/lib/auth/jwt";
import { env } from "@/lib/env";
import { siteUrl } from "@/lib/site";
import { GOOGLE_OAUTH_COOKIE } from "@/app/api/auth/google/route";

export const dynamic = "force-dynamic";

function safeTarget(value: string | null | undefined): string {
  if (!value || !value.startsWith("/") || value.startsWith("//")) {
    return "/";
  }
  return value;
}

type GoogleTokenResponse = {
  access_token: string;
  id_token?: string;
  token_type: string;
  expires_in: number;
};

type GoogleUserInfo = {
  email?: string;
  name?: string;
  email_verified?: boolean;
};

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);

  const blacklisted = await isRequestBlacklisted(request);
  if (blacklisted.blocked) {
    return NextResponse.redirect(
      new URL("/?error=acceso-suspendido", url.origin),
    );
  }

  // 1. Magic Link handling
  const magicToken = url.searchParams.get("magic_token");
  if (magicToken) {
    const result = await consumeMagicToken(magicToken);
    if (!result) {
      return NextResponse.redirect(
        new URL("/?error=link-invalido-o-expirado", url.origin),
      );
    }

    await jwtAuthAdapter.issueSession(result.email, { provider: "email" });
    return NextResponse.redirect(new URL(safeTarget(result.next), url.origin));
  }

  // 2. Google OAuth / Code handling
  const code = url.searchParams.get("code");
  const failure =
    url.searchParams.get("error_description") ?? url.searchParams.get("error");

  if (!code) {
    return NextResponse.redirect(
      new URL(`/?error=${encodeURIComponent(failure ?? "link-invalido")}`, url.origin),
    );
  }

  // Non-production dev bypass for Google
  if (
    code.startsWith("dev-") ||
    (process.env.NODE_ENV !== "production" && code === "dev-google")
  ) {
    await jwtAuthAdapter.issueSession("dev-google@zafe.test", {
      name: "Usuario Google Dev",
      provider: "google",
    });
    return NextResponse.redirect(
      new URL(safeTarget(url.searchParams.get("next")), url.origin),
    );
  }

  // Production Google OAuth code exchange
  const cookieStore = await cookies();
  const stateCookie = cookieStore.get(GOOGLE_OAUTH_COOKIE)?.value;
  const returnedState = url.searchParams.get("state");

  cookieStore.delete(GOOGLE_OAUTH_COOKIE);

  if (!stateCookie || stateCookie !== returnedState) {
    return NextResponse.redirect(
      new URL("/?error=sesion-oauth-invalida", url.origin),
    );
  }

  const statePayload = verifyJwtPayload<{ next?: string }>(
    stateCookie,
    env.TOKEN_SECRET,
  );
  if (!statePayload) {
    return NextResponse.redirect(
      new URL("/?error=sesion-oauth-expirada", url.origin),
    );
  }

  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
    return NextResponse.redirect(
      new URL("/?error=oauth-no-configurado", url.origin),
    );
  }

  try {
    const redirectUri = new URL("/auth/callback", siteUrl).toString();
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenResponse.ok) {
      return NextResponse.redirect(
        new URL("/?error=error-intercambio-token", url.origin),
      );
    }

    const tokenData = (await tokenResponse.json()) as GoogleTokenResponse;

    const userInfoResponse = await fetch(
      "https://www.googleapis.com/oauth2/v3/userinfo",
      {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      },
    );

    if (!userInfoResponse.ok) {
      return NextResponse.redirect(
        new URL("/?error=error-usuario-google", url.origin),
      );
    }

    const userInfo = (await userInfoResponse.json()) as GoogleUserInfo;
    if (!userInfo.email) {
      return NextResponse.redirect(
        new URL("/?error=email-google-no-disponible", url.origin),
      );
    }

    await jwtAuthAdapter.issueSession(userInfo.email, {
      name: userInfo.name,
      provider: "google",
    });

    return NextResponse.redirect(
      new URL(safeTarget(statePayload.next), url.origin),
    );
  } catch (error) {
    console.error("auth.google.callback.error", error);
    return NextResponse.redirect(
      new URL("/?error=error-autenticacion-google", url.origin),
    );
  }
}
