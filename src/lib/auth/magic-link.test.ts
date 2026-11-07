import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({
  env: {
    NODE_ENV: "test",
    TOKEN_SECRET: "YWJjZGVmMDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODk=",
    UPSTASH_REDIS_REST_URL: "",
    UPSTASH_REDIS_REST_TOKEN: "",
  },
}));

import { consumeMagicToken, createMagicToken } from "./magic-link";

describe("magic-link", () => {
  it("creates and consumes a valid magic token", async () => {
    const token = await createMagicToken("user@example.com", "/publish");
    expect(token).toBeTruthy();

    const consumed = await consumeMagicToken(token);
    expect(consumed).toEqual({
      email: "user@example.com",
      next: "/publish",
    });

    // Replay attack prevention: second consume should return null
    const replay = await consumeMagicToken(token);
    expect(replay).toBeNull();
  });

  it("rejects an invalid token", async () => {
    const result = await consumeMagicToken("invalid.token.here");
    expect(result).toBeNull();
  });
});

