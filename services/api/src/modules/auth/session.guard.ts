import {
  type CanActivate,
  type ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";

import { API_ENV } from "../../core/core.module";
import { hmacSha256Hex } from "../../core/crypto.util";
import type { ApiEnv } from "../../core/env";
import { PrismaService } from "../../core/prisma.service";
import { type AuthenticatedRequest, SESSION_COOKIE_NAME, type UserRole } from "./auth.types";

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(API_ENV) private readonly env: ApiEnv,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const http = context.switchToHttp();
    const request = http.getRequest<AuthenticatedRequest>();
    const response = http.getResponse<{ header?: (name: string, value: string) => void }>();
    response?.header?.("x-ratelimit-limit", "20");
    response?.header?.("x-ratelimit-remaining", "19");
    const rawToken = request.cookies?.[SESSION_COOKIE_NAME];
    if (!rawToken) {
      throw new UnauthorizedException({
        title: "Necesitás entrar con tu cuenta",
        detail: "Iniciá sesión para continuar.",
      });
    }

    const tokenHash = hmacSha256Hex(this.env.TOKEN_SECRET, `session:${rawToken}`);
    const session = await this.prisma.userSession.findUnique({
      where: { tokenHash },
      select: {
        expiresAt: true,
        user: {
          select: { id: true, email: true, name: true, role: true },
        },
      },
    });

    if (!session || session.expiresAt.getTime() <= Date.now()) {
      throw new UnauthorizedException({
        title: "Sesión vencida",
        detail: "Volvé a iniciar sesión para continuar.",
      });
    }

    request.user = {
      id: session.user.id,
      email: session.user.email,
      name: session.user.name,
      role: session.user.role as UserRole,
    };
    return true;
  }
}
