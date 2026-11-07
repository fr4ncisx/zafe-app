import "server-only";

import { createHash } from "node:crypto";
import { cookies } from "next/headers";

import { env } from "@/lib/env";
import { siteUrl } from "@/lib/site";
import { formatDisplayName } from "@/lib/user";
import { signJwtPayload, verifyJwtPayload } from "./jwt";
import type { AuthAdapter, Session, SessionPayload, UserSummary } from "./types";

export const AUTH_SESSION_COOKIE = "zafe_session";
const LEGACY_DEV_COOKIE = "zafe_dev_session";
const SESSION_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

export function deterministicUuid(seed: string): string {
  const hash = createHash("sha256").update(seed.toLowerCase().trim()).digest("hex");
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-a${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
}

export class JwtAuthAdapter implements AuthAdapter {
  async issueSession(
    email: string,
    metadata?: { name?: string; provider?: "email" | "google" },
  ): Promise<Session> {
    const cookieStore = await cookies();
    const cleanEmail = email.toLowerCase().trim();
    const userId = deterministicUuid(cleanEmail);
    const nowSec = Math.floor(Date.now() / 1000);

    const payload: SessionPayload = {
      userId,
      email: cleanEmail,
      name: metadata?.name,
      provider: metadata?.provider ?? "email",
      iat: nowSec,
      exp: nowSec + SESSION_MAX_AGE_SECONDS,
    };

    const token = signJwtPayload(payload, env.TOKEN_SECRET);
    const isHttps = env.NODE_ENV === "production" && !siteUrl.startsWith("http://");

    cookieStore.set(AUTH_SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttps,
      path: "/",
      maxAge: SESSION_MAX_AGE_SECONDS,
    });

    return { userId, email: cleanEmail };
  }

  async readSessionPayload(): Promise<SessionPayload | null> {
    const cookieStore = await cookies();
    const token =
      cookieStore.get(AUTH_SESSION_COOKIE)?.value ??
      cookieStore.get(LEGACY_DEV_COOKIE)?.value;

    if (!token) {
      return null;
    }

    const payload = verifyJwtPayload<SessionPayload>(token, env.TOKEN_SECRET);
    if (!payload || !payload.userId || !payload.email) {
      return null;
    }

    return payload;
  }

  async readSession(): Promise<Session | null> {
    const payload = await this.readSessionPayload();
    if (!payload) {
      return null;
    }

    return { userId: payload.userId, email: payload.email };
  }

  async hasSessionCookie(): Promise<boolean> {
    const session = await this.readSession();
    return session !== null;
  }

  async readUserSummary(): Promise<UserSummary | null> {
    const payload = await this.readSessionPayload();
    if (!payload) {
      return null;
    }

    return {
      displayName: formatDisplayName(payload.name, payload.email),
      email: payload.email,
    };
  }

  async signOut(): Promise<void> {
    const cookieStore = await cookies();
    cookieStore.delete(AUTH_SESSION_COOKIE);
    cookieStore.delete(LEGACY_DEV_COOKIE);
  }
}

export const jwtAuthAdapter = new JwtAuthAdapter();

