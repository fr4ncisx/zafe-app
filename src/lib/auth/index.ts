import "server-only";

import { jwtAuthAdapter } from "./jwt-adapter";
import type { Session, UserSummary } from "./types";

export { jwtAuthAdapter as authAdapter } from "./jwt-adapter";
export * from "./types";
export * from "./jwt";
export * from "./magic-link";

export async function readSession(): Promise<Session | null> {
  return jwtAuthAdapter.readSession();
}

export async function hasSessionCookie(): Promise<boolean> {
  return jwtAuthAdapter.hasSessionCookie();
}

export async function readUserSummary(): Promise<UserSummary | null> {
  return jwtAuthAdapter.readUserSummary();
}

export async function signOutSession(): Promise<void> {
  return jwtAuthAdapter.signOut();
}
