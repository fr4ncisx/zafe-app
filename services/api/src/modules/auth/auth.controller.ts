import { Body, Controller, Get, HttpCode, HttpStatus, Inject, Post, Query, Req, Res, UseGuards } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import type { FastifyReply } from "fastify";
import { z } from "zod";

import { API_ENV } from "../../core/core.module";
import type { ApiEnv } from "../../core/env";
import { ZodValidationPipe } from "../../core/zod-validation.pipe";
import { AuthService } from "./auth.service";
import { type AuthenticatedRequest, SESSION_COOKIE_NAME } from "./auth.types";
import { SessionGuard } from "./session.guard";

const otpSchema = z.object({
  email: z.email("Ingresá un correo válido"),
  next: z.string().max(256).optional().default("/"),
});

type OtpInput = z.infer<typeof otpSchema>;

@ApiTags("auth")
@Controller("api/auth")
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    @Inject(API_ENV) private readonly env: ApiEnv,
  ) {}

  @Post("otp")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Request a single-use magic login link" })
  async requestOtp(@Body(new ZodValidationPipe(otpSchema)) body: OtpInput) {
    const { callbackUrl } = await this.authService.createMagicLink(body.email, body.next);
    await this.authService.sendMagicLinkEmail(body.email, callbackUrl);
    const effectiveEnv = this.env.APP_ENV ?? this.env.NODE_ENV;
    return {
      ok: true,
      message: "Si el correo es válido, vas a recibir un enlace para entrar.",
      ...(effectiveEnv === "test" ? { devMagicLink: callbackUrl } : {}),
    };
  }

  @Get("google")
  @ApiOperation({ summary: "Start Google OAuth 2.0 sign-in flow" })
  google(@Query("next") next: string | undefined, @Res() reply: FastifyReply) {
    const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
    const siteUrl = this.env.NEXT_PUBLIC_SITE_URL.replace(/\/+$/, "");

    if (!this.env.GOOGLE_CLIENT_ID || !this.env.GOOGLE_CLIENT_SECRET) {
      if (this.env.NODE_ENV === "development") {
        const target = new URL("/auth/callback", siteUrl);
        target.searchParams.set("code", "dev-google");
        if (safeNext !== "/") target.searchParams.set("next", safeNext);
        return reply.redirect(target.toString());
      }
      return reply.redirect(`${siteUrl}/?error=oauth-no-configurado`);
    }

    const state = this.authService.createOAuthState(safeNext);
    reply.setCookie("zafe_oauth_state", state, {
      httpOnly: true,
      sameSite: "lax",
      secure: this.env.NODE_ENV === "production" && !siteUrl.startsWith("http://"),
      path: "/",
      maxAge: 600,
    });

    const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    authUrl.searchParams.set("client_id", this.env.GOOGLE_CLIENT_ID);
    authUrl.searchParams.set("redirect_uri", `${siteUrl}/auth/callback`);
    authUrl.searchParams.set("response_type", "code");
    authUrl.searchParams.set("scope", "openid email profile");
    authUrl.searchParams.set("state", state);
    return reply.redirect(authUrl.toString());
  }

  @Post("signout")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Revoke the active session cookie" })
  async signOut(@Req() req: AuthenticatedRequest, @Res({ passthrough: true }) reply: FastifyReply) {
    const rawToken = req.cookies?.[SESSION_COOKIE_NAME];
    await this.authService.revokeSession(rawToken);
    reply.clearCookie(SESSION_COOKIE_NAME, { path: "/" });
    return { ok: true };
  }

  @Get("callback")
  @ApiOperation({ summary: "Verify a single-use magic link or OAuth callback and issue an HttpOnly session cookie" })
  async callback(
    @Query("magic_token") magicToken: string | undefined,
    @Query("code") code: string | undefined,
    @Query("state") state: string | undefined,
    @Query("next") next: string | undefined,
    @Req() req: AuthenticatedRequest,
    @Res() reply: FastifyReply,
  ) {
    const siteUrl = this.env.NEXT_PUBLIC_SITE_URL.replace(/\/+$/, "");
    const secureCookie = this.env.NODE_ENV === "production" && !siteUrl.startsWith("http://");

    if (code === "dev-google" && this.env.NODE_ENV === "development") {
      const exchanged = await this.authService.createDevSession(next ?? "/");
      reply.setCookie(SESSION_COOKIE_NAME, exchanged.sessionToken, {
        httpOnly: true,
        sameSite: "lax",
        secure: false,
        path: "/",
        maxAge: 30 * 24 * 60 * 60,
      });
      return reply.redirect(exchanged.nextPath);
    }

    if (code) {
      const cookieState = req.cookies?.zafe_oauth_state;
      reply.clearCookie("zafe_oauth_state", { path: "/" });
      const verifiedState = this.authService.verifyOAuthState(state, cookieState);
      if (!verifiedState) {
        return reply.code(302).header("location", `${siteUrl}/?error=oauth-fallo`).send();
      }
      const exchanged = await this.authService.exchangeGoogleCode(
        code,
        `${siteUrl}/auth/callback`,
        verifiedState.nextPath,
      );
      if (!exchanged) {
        return reply.code(302).header("location", `${siteUrl}/?error=oauth-fallo`).send();
      }
      reply.setCookie(SESSION_COOKIE_NAME, exchanged.sessionToken, {
        httpOnly: true,
        sameSite: "lax",
        secure: secureCookie,
        path: "/",
        maxAge: 30 * 24 * 60 * 60,
      });
      return reply.redirect(exchanged.nextPath);
    }

    if (!magicToken) {
      return reply.code(302).header("location", `${siteUrl}/?error=link-invalido-o-expirado`).send();
    }
    const exchanged = await this.authService.exchangeMagicLink(magicToken);
    if (!exchanged) {
      return reply.code(302).header("location", `${siteUrl}/?error=link-invalido-o-expirado`).send();
    }
    reply.setCookie(SESSION_COOKIE_NAME, exchanged.sessionToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: secureCookie,
      path: "/",
      maxAge: 30 * 24 * 60 * 60,
    });
    return reply.code(302).header("location", exchanged.nextPath).send();
  }

  @Get("me")
  @ApiOperation({ summary: "Return the authenticated user summary or null without 401" })
  async me(@Req() req: AuthenticatedRequest) {
    const rawToken = req.cookies?.[SESSION_COOKIE_NAME];
    const user = await this.authService.readSessionUser(rawToken);
    return { user };
  }

  @Get("session")
  @UseGuards(SessionGuard)
  @ApiOperation({ summary: "Return the authenticated user summary" })
  session(@Req() req: AuthenticatedRequest) {
    return { user: req.user };
  }
}
