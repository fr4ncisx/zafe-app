import { afterEach, describe, expect, it, vi } from "vitest";

const validEnv = {
  NODE_ENV: "test" as const,
  DATABASE_URL: "postgres://user:pass@db.example.com:5432/postgres",
  DIRECT_URL: "postgres://user:pass@db.example.com:5432/postgres",
  CONTACT_ENCRYPTION_KEY: Buffer.alloc(32, 1).toString("base64"),
  TOKEN_SECRET: Buffer.alloc(32, 9).toString("base64"),
  OBJECT_STORAGE_REGION: "us-east-1",
  OBJECT_STORAGE_ENDPOINT: "http://127.0.0.1:4568",
  OBJECT_STORAGE_ACCESS_KEY_ID: "key-id",
  OBJECT_STORAGE_SECRET_ACCESS_KEY: "secret",
  OBJECT_STORAGE_BUCKET: "bucket",
  OBJECT_STORAGE_PUBLIC_BASE_URL: "https://cdn.example.com/",
  UPSTASH_REDIS_REST_URL: "https://redis.example.com",
  UPSTASH_REDIS_REST_TOKEN: "redis-token",
  GEOCODER_ALLOWED_HOSTS: "nominatim.openstreetmap.org",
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

  it("uses the configured endpoint and never derives a host from a region", async () => {
    const { storageEndpoint, storageConfig } = await loadModule();
    const { env } = await import("./env");

    /*
      The old behaviour was `B2_ENDPOINT || https://s3.{region}.backblazeb2.com`,
      which meant the storage layer carried one company's idea of where a bucket
      lives and every other host had to be reached by opting out of it. The address
      is now configured and nothing is derived, so a second server is six values in
      `.env` rather than a code change.
    */
    expect(storageEndpoint).toBe(env.OBJECT_STORAGE_ENDPOINT);
    expect(storageEndpoint).toBe("http://127.0.0.1:4568");
    expect(storageConfig.endpoint).toBe(storageEndpoint);
  });

  it("addresses the bucket in path style, which is what these servers need", async () => {
    const { storageConfig } = await loadModule();

    /*
      `host/bucket/key` rather than `bucket.host/key`. s3rver and MinIO cannot
      resolve a bucket inside a host name, so this used to be derived from whether
      an endpoint override was present and is now simply true: one reachable
      position is not a setting.
    */
    expect(storageConfig.pathStyle).toBe(true);
  });
});
