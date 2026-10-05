import { describe, expect, it, vi } from "vitest";

import {
  TOKEN_COOKIE,
  clearTokenCookie,
  parsePendingToken,
  serializeTokenCookie,
} from "./token-cookie";

const LISTING_ID = "0f1a2b3c-4d5e-6f70-8192-a3b4c5d6e7f8";
const TOKEN = "a".repeat(43);

describe("token cookie", () => {
  it("scopes the cookie to the success page and keeps it http only", () => {
    const header = serializeTokenCookie(LISTING_ID, TOKEN);

    expect(header).toContain(`${TOKEN_COOKIE}=`);
    expect(header).toContain("Path=/published");
    expect(header).toContain("HttpOnly");
    expect(header).toContain("SameSite=Lax");
    expect(header).toContain("Max-Age=600");
  });

  it("marks the cookie secure in production", () => {
    vi.stubEnv("NODE_ENV", "production");

    expect(serializeTokenCookie(LISTING_ID, TOKEN)).toContain("Secure");

    vi.unstubAllEnvs();
  });

  it("omits the secure flag outside production", () => {
    vi.stubEnv("NODE_ENV", "development");

    expect(serializeTokenCookie(LISTING_ID, TOKEN)).not.toContain("Secure");

    vi.unstubAllEnvs();
  });

  it("round trips the value", () => {
    const header = serializeTokenCookie(LISTING_ID, TOKEN);
    const value = header.split(";")[0]?.split("=")[1] ?? "";

    expect(parsePendingToken(value)).toEqual({
      listingId: LISTING_ID,
      token: TOKEN,
    });
  });

  it("returns null when the cookie is absent", () => {
    expect(parsePendingToken(undefined)).toBeNull();
    expect(parsePendingToken("")).toBeNull();
  });

  it("rejects a value that is not a uuid plus token", () => {
    expect(parsePendingToken("not-a-uuid:token")).toBeNull();
    expect(parsePendingToken(`${LISTING_ID}:short`)).toBeNull();
    expect(parsePendingToken(`${LISTING_ID}`)).toBeNull();
    expect(parsePendingToken(":::")).toBeNull();
  });

  it("rejects a token with unexpected characters", () => {
    expect(parsePendingToken(`${LISTING_ID}:${"a".repeat(42)}+`)).toBeNull();
  });

  it("survives a value that is not uri encoded", () => {
    expect(parsePendingToken("%E0%A4%A")).toBeNull();
  });

  it("clears the cookie with the same scope", () => {
    const header = clearTokenCookie();

    expect(header).toContain(`${TOKEN_COOKIE}=;`);
    expect(header).toContain("Path=/published");
    expect(header).toContain("Max-Age=0");
  });
});
