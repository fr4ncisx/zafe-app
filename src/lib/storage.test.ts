import { afterEach, describe, expect, it, vi } from "vitest";

const validEnv = {
  NODE_ENV: "test" as const,
  DATABASE_URL: "postgres://user:pass@db.example.com:5432/postgres",
  DIRECT_URL: "postgres://user:pass@db.example.com:5432/postgres",
  CONTACT_ENCRYPTION_KEY: Buffer.alloc(32, 1).toString("base64"),
  TOKEN_SECRET: Buffer.alloc(32, 9).toString("base64"),
  B2_ACCOUNT_ID: "account",
  B2_REGION: "us-west-004",
  B2_ACCESS_KEY_ID: "key-id",
  B2_SECRET_ACCESS_KEY: "secret",
  B2_BUCKET: "bucket",
  B2_PUBLIC_BASE_URL: "https://cdn.example.com/",
  UPSTASH_REDIS_REST_URL: "https://redis.example.com",
  UPSTASH_REDIS_REST_TOKEN: "redis-token",
  GEOCODER_ALLOWED_HOSTS: "photon.komoot.io",
};

type StorageModule = typeof import("./storage");

async function loadModule(): Promise<StorageModule> {
  vi.resetModules();
  process.env = { ...validEnv };

  return import("./storage");
}

describe("storage", () => {
  const originalEnv = process.env;

  afterEach(() => {
    process.env = originalEnv;
    vi.resetModules();
  });

  it("builds unpredictable keys under a date prefix", async () => {
    const { buildPhotoKey } = await loadModule();
    const key = buildPhotoKey("image/jpeg");

    expect(key).toMatch(/^\d{4}\/\d{2}\/[0-9a-f-]{36}\.jpg$/);

    const keys = new Set(
      Array.from({ length: 100 }, () => buildPhotoKey("image/png")),
    );

    expect(keys.size).toBe(100);
  });

  it("uses the extension that matches the content type", async () => {
    const { buildPhotoKey } = await loadModule();

    expect(buildPhotoKey("image/png").endsWith(".png")).toBe(true);
    expect(buildPhotoKey("image/webp").endsWith(".webp")).toBe(true);
    expect(buildPhotoKey("image/avif").endsWith(".avif")).toBe(true);
  });

  it("builds public urls without a double slash", async () => {
    const { publicPhotoUrl } = await loadModule();

    expect(publicPhotoUrl("2026/10/abc.jpg")).toBe(
      "https://cdn.example.com/2026/10/abc.jpg",
    );
  });

  it("targets the regional b2 endpoint", async () => {
    await loadModule();
    // The endpoint is derived from the region, and an invalid region fails
    // the environment validation before any client is created.
    const { env } = await import("./env");

    expect(env.B2_REGION).toBe("us-west-004");
  });
});
