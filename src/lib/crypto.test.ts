import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const KEY_A = Buffer.alloc(32, 1).toString("base64");
const KEY_B = Buffer.alloc(32, 2).toString("base64");

const validEnv = {
  NODE_ENV: "test" as const,
  DATABASE_URL: "postgres://user:pass@db.example.com:5432/postgres",
  DIRECT_URL: "postgres://user:pass@db.example.com:5432/postgres",
  CONTACT_ENCRYPTION_KEY: KEY_A,
  TOKEN_SECRET: Buffer.alloc(32, 9).toString("base64"),
  OBJECT_STORAGE_REGION: "us-east-1",
  OBJECT_STORAGE_ENDPOINT: "http://127.0.0.1:9000",
  OBJECT_STORAGE_ACCESS_KEY_ID: "key-id",
  OBJECT_STORAGE_SECRET_ACCESS_KEY: "secret",
  OBJECT_STORAGE_BUCKET: "bucket",
  OBJECT_STORAGE_PUBLIC_BASE_URL: "https://cdn.example.com",
  UPSTASH_REDIS_REST_URL: "https://redis.example.com",
  UPSTASH_REDIS_REST_TOKEN: "redis-token",
  GEOCODER_ALLOWED_HOSTS: "nominatim.openstreetmap.org",
};

type Crypto = typeof import("./crypto");

async function loadCrypto(env: NodeJS.ProcessEnv = validEnv): Promise<Crypto> {
  vi.resetModules();
  process.env = { ...env };

  return import("./crypto");
}

describe("crypto", () => {
  const originalEnv = process.env;

  afterEach(() => {
    process.env = originalEnv;
    vi.resetModules();
  });

  describe("contact encryption", () => {
    it("round trips a contact value", async () => {
      const { encryptContact, decryptContact } = await loadCrypto();
      const payload = encryptContact("+54 341 555 1234");

      expect(decryptContact(payload)).toBe("+54 341 555 1234");
    });

    it("never stores the plaintext in the payload", async () => {
      const { encryptContact } = await loadCrypto();
      const payload = encryptContact("ana@example.com");

      expect(payload).not.toContain("ana@example.com");
    });

    it("prefixes the payload with the key version", async () => {
      const { encryptContact, CURRENT_KEY_VERSION } = await loadCrypto();

      expect(encryptContact("value").startsWith(`${CURRENT_KEY_VERSION}:`)).toBe(
        true,
      );
    });

    it("uses a fresh iv for every call", async () => {
      const { encryptContact } = await loadCrypto();

      expect(encryptContact("same")).not.toBe(encryptContact("same"));
    });

    it("detects tampering", async () => {
      const { encryptContact, decryptContact } = await loadCrypto();
      const [version, body] = encryptContact("+54 341 555 1234").split(":");
      const bytes = Buffer.from(body, "base64");
      bytes[bytes.length - 1] ^= 0xff;

      expect(() =>
        decryptContact(`${version}:${bytes.toString("base64")}`),
      ).toThrow();
    });

    it("refuses a payload without a version prefix", async () => {
      const { decryptContact } = await loadCrypto();

      expect(() => decryptContact("justbase64value")).toThrow(
        /version prefix/,
      );
    });

    it("refuses an unknown key version", async () => {
      const { encryptContact, decryptContact } = await loadCrypto();
      const payload = encryptContact("value").replace(/^v1:/, "v7:");

      expect(() => decryptContact(payload)).toThrow(/Unknown ciphertext key/);
    });

    it("cannot be decrypted with a different key", async () => {
      const { encryptContact } = await loadCrypto(validEnv);
      const payload = encryptContact("+54 341 555 1234");

      const other = await loadCrypto({
        ...validEnv,
        CONTACT_ENCRYPTION_KEY: KEY_B,
      });

      expect(() => other.decryptContact(payload)).toThrow();
    });

    it("handles empty and unicode values", async () => {
      const { encryptContact, decryptContact } = await loadCrypto();

      for (const value of ["", "ñandú 🐧", "a".repeat(4096)]) {
        expect(decryptContact(encryptContact(value))).toBe(value);
      }
    });
  });

  describe("tokens", () => {
    it("generates url safe tokens with enough entropy", async () => {
      const { generateDeletionToken, cryptoConstants } = await loadCrypto();
      const token = generateDeletionToken();

      expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
      // 32 random bytes encode to 43 base64url characters.
      expect(token).toHaveLength(43);
      expect(cryptoConstants.tokenBytes).toBe(32);
    });

    it("generates a different token every time", async () => {
      const { generateDeletionToken } = await loadCrypto();
      const tokens = new Set(
        Array.from({ length: 200 }, () => generateDeletionToken()),
      );

      expect(tokens.size).toBe(200);
    });

    it("hashes deterministically with HMAC-SHA256", async () => {
      const { hashToken } = await loadCrypto();

      expect(hashToken("token")).toBe(hashToken("token"));
      expect(hashToken("token")).toMatch(/^[0-9a-f]{64}$/);
    });

    it("verifies a matching token", async () => {
      const { createTokenPair, verifyToken } = await loadCrypto();
      const { token, tokenHash } = createTokenPair();

      expect(verifyToken(token, tokenHash)).toBe(true);
    });

    it("rejects a wrong token without throwing", async () => {
      const { createTokenPair, verifyToken } = await loadCrypto();
      const { tokenHash } = createTokenPair();

      expect(verifyToken("not-the-token", tokenHash)).toBe(false);
      expect(verifyToken("", tokenHash)).toBe(false);
    });

    it("rejects a malformed stored hash without throwing", async () => {
      const { verifyToken } = await loadCrypto();

      expect(verifyToken("token", "short")).toBe(false);
      expect(verifyToken("token", "")).toBe(false);
    });

    it("never returns the raw token from the pair", async () => {
      const { createTokenPair } = await loadCrypto();
      const { token, tokenHash } = createTokenPair();

      expect(tokenHash).not.toContain(token);
    });
  });

  beforeEach(() => {
    process.env = { ...validEnv };
  });
});
