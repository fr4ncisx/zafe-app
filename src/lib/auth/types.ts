export type Session = {
  userId: string;
  email: string | null;
};

export type UserSummary = {
  displayName: string;
  email: string | null;
};

export type SessionPayload = {
  userId: string;
  email: string;
  name?: string;
  provider: "email" | "google";
  iat: number;
  exp: number;
};

export interface AuthAdapter {
  issueSession(
    email: string,
    metadata?: { name?: string; provider?: "email" | "google" },
  ): Promise<Session>;
  readSession(): Promise<Session | null>;
  hasSessionCookie(): Promise<boolean>;
  readUserSummary(): Promise<UserSummary | null>;
  signOut(): Promise<void>;
}
