import { beforeEach, describe, expect, it, vi } from "vitest";

const mockCookieStore = new Map<string, { value: string; options?: unknown }>();

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => mockCookieStore.get(name),
    set: (name: string, value: string, options?: unknown) => {
      mockCookieStore.set(name, { value, options });
    },
    delete: (name: string) => {
      mockCookieStore.delete(name);
    },
    getAll: () =>
      Array.from(mockCookieStore.entries()).map(([name, { value }]) => ({
        name,
        value,
      })),
  }),
}));

vi.mock("@/lib/env", () => ({
  env: {
    NODE_ENV: "test",
    TOKEN_SECRET: "YWJjZGVmMDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODk=",
  },
}));

import { AUTH_SESSION_COOKIE, jwtAuthAdapter } from "./jwt-adapter";

describe("JwtAuthAdapter", () => {
  beforeEach(() => {
    mockCookieStore.clear();
  });

  it("issues and reads a signed native JWT session", async () => {
    const session = await jwtAuthAdapter.issueSession("tester@zafe.test", {
      name: "Juan Tester",
    });
    expect(session.email).toBe("tester@zafe.test");
    expect(session.userId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );

    const read = await jwtAuthAdapter.readSession();
    expect(read).toEqual({
      userId: session.userId,
      email: "tester@zafe.test",
    });

    const hasCookie = await jwtAuthAdapter.hasSessionCookie();
    expect(hasCookie).toBe(true);

    const userSummary = await jwtAuthAdapter.readUserSummary();
    expect(userSummary).toEqual({
      displayName: "Juan T.",
      email: "tester@zafe.test",
    });
  });

  it("rejects a session cookie with a forged signature", async () => {
    await jwtAuthAdapter.issueSession("tester@zafe.test");
    const raw = mockCookieStore.get(AUTH_SESSION_COOKIE)!.value;
    const [header, body] = raw.split(".");

    mockCookieStore.set(AUTH_SESSION_COOKIE, {
      value: `${header}.${body}.forgedsignature1234567890`,
    });

    const read = await jwtAuthAdapter.readSession();
    expect(read).toBeNull();
  });

  it("clears cookies on signOut", async () => {
    await jwtAuthAdapter.issueSession("tester@zafe.test");
    expect(mockCookieStore.has(AUTH_SESSION_COOKIE)).toBe(true);

    await jwtAuthAdapter.signOut();
    expect(mockCookieStore.has(AUTH_SESSION_COOKIE)).toBe(false);
  });
});
