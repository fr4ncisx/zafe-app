import type { FastifyRequest } from "fastify";

export type UserRole = "USER" | "MODERATOR" | "ADMIN";

export type SessionUser = {
  id: string;
  email: string;
  name: string | null;
  role: UserRole;
};

export type AuthenticatedRequest = FastifyRequest & {
  user?: SessionUser;
};

export const SESSION_COOKIE_NAME = "zafe_session";
