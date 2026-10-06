import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const KEY_32_BYTES = Buffer.alloc(32, 7).toString("base64");

const validEnv = {
  NODE_ENV: "test" as const,
  DATABASE_URL: "postgres://user:pass@db.example.com:5432/postgres",
  DIRECT_URL: "postgres://user:pass@db.example.com:5432/postgres",
  CONTACT_ENCRYPTION_KEY: KEY_32_BYTES,
  TOKEN_SECRET: KEY_32_BYTES,
  OBJECT_STORAGE_REGION: "us-east-1",
  OBJECT_STORAGE_ENDPOINT: "http://127.0.0.1:4568",
  OBJECT_STORAGE_ACCESS_KEY_ID: "key-id",
  OBJECT_STORAGE_SECRET_ACCESS_KEY: "secret",
  OBJECT_STORAGE_BUCKET: "bucket",
  OBJECT_STORAGE_PUBLIC_BASE_URL: "https://cdn.example.com",
  UPSTASH_REDIS_REST_URL: "https://redis.example.com",
  UPSTASH_REDIS_REST_TOKEN: "redis-token",
  GEOCODER_ALLOWED_HOSTS: "photon.komoot.io, nominatim.openstreetmap.org",
};

async function importEnv() {
  vi.resetModules();
  return import("./env");
}

describe("env", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...validEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.resetModules();
  });

  it("parses a complete environment", async () => {
    const { env } = await importEnv();

    expect(env.OBJECT_STORAGE_BUCKET).toBe("bucket");
    expect(env.CONTACT_ENCRYPTION_KEY).toBe(KEY_32_BYTES);
  });

  it("normalizes the geocoder allowlist", async () => {
    const { geocoderAllowedHosts } = await importEnv();

    expect(geocoderAllowedHosts).toEqual([
      "photon.komoot.io",
      "nominatim.openstreetmap.org",
    ]);
  });

  it("fails fast and names the missing variable", async () => {
    delete process.env.TOKEN_SECRET;

    await expect(importEnv()).rejects.toThrow(/TOKEN_SECRET: Required/);
  });

  it("rejects a key that is not 32 bytes", async () => {
    process.env.CONTACT_ENCRYPTION_KEY = Buffer.alloc(16).toString("base64");

    await expect(importEnv()).rejects.toThrow(/CONTACT_ENCRYPTION_KEY/);
  });

  it("rejects a database url that is not postgres", async () => {
    process.env.DATABASE_URL = "mysql://user:pass@db.example.com:3306/app";

    await expect(importEnv()).rejects.toThrow(/DATABASE_URL/);
  });

  it("never exposes secrets through the public prefix", async () => {
    const { env } = await importEnv();
    const publicKeys = Object.keys(env).filter((key) =>
      key.startsWith("NEXT_PUBLIC_"),
    );

    expect(publicKeys).toEqual([]);
  });
});
