import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { env } from "@/lib/env";
import { siteUrl } from "@/lib/site";
import { signJwtPayload } from "@/lib/auth/jwt";

export const dynamic = "force-dynamic";

export const GOOGLE_OAUTH_COOKIE = "zafe_oauth_state";

function safeTarget(value: string | null): string {
  if (!value || !value.startsWith("/") || value.startsWith("//")) {
    return "/";
  }
  return value;
}

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const next = safeTarget(url.searchParams.get("next"));

  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
    if (process.env.NODE_ENV !== "production") {
      const callbackUrl = new URL("/auth/callback", url.origin);
      callbackUrl.searchParams.set("code", "dev-google");
      if (next !== "/") {
        callbackUrl.searchParams.set("next", next);
      }
      return NextResponse.redirect(callbackUrl);
    }

    return NextResponse.redirect(
      new URL("/?error=oauth-no-configurado", url.origin),
    );
  }

  const nonce = randomBytes(16).toString("hex");
  const statePayload = {
    nonce,
    next,
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 10 * 60,
  };

  const stateToken = signJwtPayload(statePayload, env.TOKEN_SECRET);
  const cookieStore = await cookies();

  cookieStore.set(GOOGLE_OAUTH_COOKIE, stateToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: env.NODE_ENV === "production",
    path: "/",
    maxAge: 10 * 60,
  });

  const redirectUri = new URL("/auth/callback", siteUrl).toString();
  const googleAuthUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  googleAuthUrl.searchParams.set("client_id", env.GOOGLE_CLIENT_ID);
  googleAuthUrl.searchParams.set("redirect_uri", redirectUri);
  googleAuthUrl.searchParams.set("response_type", "code");
  googleAuthUrl.searchParams.set("scope", "openid email profile");
  googleAuthUrl.searchParams.set("state", stateToken);

  return NextResponse.redirect(googleAuthUrl);
}

