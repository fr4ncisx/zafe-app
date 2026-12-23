import { randomBytes } from "node:crypto";

import { Inject, Injectable, ServiceUnavailableException } from "@nestjs/common";
import { z } from "zod";

import { API_ENV } from "../../core/core.module";
import { hmacSha256Hex, safeEqualHex } from "../../core/crypto.util";
import type { ApiEnv } from "../../core/env";
import { PrismaService } from "../../core/prisma.service";

const MAGIC_LINK_TTL_MS = 15 * 60 * 1000;
const OAUTH_STATE_TTL_MS = 10 * 60 * 1000;

const googleTokenSchema = z.object({
  access_token: z.string().min(1),
});

const googleUserInfoSchema = z.object({
  email: z.email(),
  email_verified: z.boolean().optional(),
  name: z.string().optional(),
});

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(API_ENV) private readonly env: ApiEnv,
  ) {}

  async createMagicLink(email: string, nextPath: string): Promise<{ callbackUrl: string }> {
    const normalizedEmail = email.trim().toLowerCase();
    const rawToken = randomBytes(32).toString("base64url");
    const tokenHash = hmacSha256Hex(this.env.TOKEN_SECRET, `magic-link:${rawToken}`);
    const safeNext = nextPath.startsWith("/") && !nextPath.startsWith("//") ? nextPath : "/";

    await this.prisma.magicLinkToken.create({
      data: {
        email: normalizedEmail,
        tokenHash,
        nextPath: safeNext,
        expiresAt: new Date(Date.now() + MAGIC_LINK_TTL_MS),
      },
    });

    const base = this.env.NEXT_PUBLIC_SITE_URL.replace(/\/+$/, "");
    return {
      callbackUrl: `${base}/auth/callback?magic_token=${encodeURIComponent(rawToken)}`,
    };
  }

  async exchangeMagicLink(rawToken: string): Promise<{ sessionToken: string; nextPath: string } | null> {
    const tokenHash = hmacSha256Hex(this.env.TOKEN_SECRET, `magic-link:${rawToken}`);
    const record = await this.prisma.magicLinkToken.findUnique({
      where: { tokenHash },
      select: { id: true, email: true, nextPath: true, expiresAt: true, consumedAt: true },
    });
    if (!record || record.consumedAt || record.expiresAt.getTime() <= Date.now()) {
      return null;
    }

    const consumed = await this.prisma.magicLinkToken.updateMany({
      where: { id: record.id, consumedAt: null },
      data: { consumedAt: new Date() },
    });
    if (consumed.count === 0) return null;

    const user = await this.prisma.user.upsert({
      where: { email: record.email },
      update: {},
      create: { email: record.email },
      select: { id: true },
    });

    const sessionToken = randomBytes(32).toString("base64url");
    const sessionHash = hmacSha256Hex(this.env.TOKEN_SECRET, `session:${sessionToken}`);
    await this.prisma.userSession.create({
      data: {
        userId: user.id,
        tokenHash: sessionHash,
        provider: "magic_link",
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
    });

    const rawNext = record.nextPath ?? "/";
    const safeNext = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/";
    return { sessionToken, nextPath: safeNext };
  }

  createOAuthState(nextPath: string): string {
    const payload = Buffer.from(
      JSON.stringify({ nonce: randomBytes(12).toString("hex"), next: nextPath, iat: Date.now() }),
      "utf8",
    ).toString("base64url");
    const sig = hmacSha256Hex(this.env.TOKEN_SECRET, `oauth:${payload}`);
    return `${payload}.${sig}`;
  }

  verifyOAuthState(state: string | undefined, cookieState: string | undefined): { nextPath: string } | null {
    if (!state || !cookieState || state !== cookieState) return null;
    const parts = state.split(".");
    if (parts.length !== 2) return null;
    const [payload, sig] = parts;
    if (!payload || !sig) return null;
    const expected = hmacSha256Hex(this.env.TOKEN_SECRET, `oauth:${payload}`);
    if (!safeEqualHex(expected, sig)) return null;

    try {
      const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
        next?: unknown;
        iat?: unknown;
      };
      if (typeof parsed.iat !== "number" || Date.now() - parsed.iat > OAUTH_STATE_TTL_MS) {
        return null;
      }
      const rawNext = typeof parsed.next === "string" ? parsed.next : "/";
      const nextPath = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/";
      return { nextPath };
    } catch {
      return null;
    }
  }

  async sendMagicLinkEmail(email: string, callbackUrl: string): Promise<void> {
    if (!this.env.RESEND_API_KEY || !this.env.EMAIL_FROM) {
      return;
    }
    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          authorization: `Bearer ${this.env.RESEND_API_KEY}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          from: this.env.EMAIL_FROM,
          to: [email],
          subject: "Tu enlace para entrar a Zafé",
          html: `<p>Usá este enlace de un solo uso para entrar a Zafé (vence en 15 minutos):</p><p><a href="${callbackUrl}">Entrar a Zafé</a></p>`,
        }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) {
        throw new ServiceUnavailableException({
          title: "No pudimos enviar el correo en este momento",
          detail: "Probá de nuevo en unos minutos o entrá con Google.",
        });
      }
    } catch (error) {
      if (error instanceof ServiceUnavailableException) throw error;
      throw new ServiceUnavailableException({
        title: "No pudimos conectar con el servicio de correo",
        detail: "Probá de nuevo en unos minutos o entrá con Google.",
      });
    }
  }

  async exchangeGoogleCode(
    code: string,
    redirectUri: string,
    nextPath: string,
  ): Promise<{ sessionToken: string; nextPath: string } | null> {
    if (!this.env.GOOGLE_CLIENT_ID || !this.env.GOOGLE_CLIENT_SECRET) {
      return null;
    }
    try {
      const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          code,
          client_id: this.env.GOOGLE_CLIENT_ID,
          client_secret: this.env.GOOGLE_CLIENT_SECRET,
          redirect_uri: redirectUri,
          grant_type: "authorization_code",
        }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!tokenRes.ok) return null;
      const tokenParsed = googleTokenSchema.safeParse(await tokenRes.json());
      if (!tokenParsed.success) return null;

      const userRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
        headers: { authorization: `Bearer ${tokenParsed.data.access_token}` },
        signal: AbortSignal.timeout(10_000),
      });
      if (!userRes.ok) return null;
      const userParsed = googleUserInfoSchema.safeParse(await userRes.json());
      if (!userParsed.success || userParsed.data.email_verified === false) return null;

      const email = userParsed.data.email.trim().toLowerCase();
      const user = await this.prisma.user.upsert({
        where: { email },
        update: userParsed.data.name ? { name: userParsed.data.name } : {},
        create: { email, name: userParsed.data.name ?? null },
        select: { id: true },
      });

      const sessionToken = randomBytes(32).toString("base64url");
      const sessionHash = hmacSha256Hex(this.env.TOKEN_SECRET, `session:${sessionToken}`);
      await this.prisma.userSession.create({
        data: {
          userId: user.id,
          tokenHash: sessionHash,
          provider: "google",
          expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        },
      });
      return { sessionToken, nextPath };
    } catch {
      return null;
    }
  }

  async createDevSession(nextPath: string): Promise<{ sessionToken: string; nextPath: string }> {
    const user = await this.prisma.user.upsert({
      where: { email: "dev@zafe.local" },
      update: {},
      create: { email: "dev@zafe.local", name: "Desarrollo Local" },
      select: { id: true },
    });
    const sessionToken = randomBytes(32).toString("base64url");
    const sessionHash = hmacSha256Hex(this.env.TOKEN_SECRET, `session:${sessionToken}`);
    await this.prisma.userSession.create({
      data: {
        userId: user.id,
        tokenHash: sessionHash,
        provider: "google",
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
    });
    const safeNext = nextPath.startsWith("/") && !nextPath.startsWith("//") ? nextPath : "/";
    return { sessionToken, nextPath: safeNext };
  }

  async readSessionUser(rawToken: string | undefined) {
    if (!rawToken) return null;
    const tokenHash = hmacSha256Hex(this.env.TOKEN_SECRET, `session:${rawToken}`);
    const session = await this.prisma.userSession.findUnique({
      where: { tokenHash },
      select: {
        expiresAt: true,
        user: { select: { id: true, email: true, name: true, role: true } },
      },
    });
    if (!session || session.expiresAt.getTime() <= Date.now()) return null;
    return session.user;
  }

  async revokeSession(rawToken: string | undefined): Promise<void> {
    if (!rawToken) return;
    const tokenHash = hmacSha256Hex(this.env.TOKEN_SECRET, `session:${rawToken}`);
    await this.prisma.userSession.deleteMany({ where: { tokenHash } });
  }
}
