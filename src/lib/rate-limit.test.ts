import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const slidingWindow = vi.fn((limit: number, window: string) => ({
  limit,
  window,
}));

const limit = vi.fn();

class FakeRatelimit {
  constructor(public options: unknown) {}
  limit = limit;
}

const redisConstructor = vi.fn();

vi.mock("@upstash/ratelimit", () => ({
  Ratelimit: Object.assign(FakeRatelimit, { slidingWindow }),
}));

vi.mock("@upstash/redis", () => ({
  Redis: class {
    constructor(options: unknown) {
      redisConstructor(options);
    }
  },
}));

const validEnv = {
  NODE_ENV: "test" as const,
  DATABASE_URL: "postgres://user:pass@db.example.com:5432/postgres",
  DIRECT_URL: "postgres://user:pass@db.example.com:5432/postgres",
  CONTACT_ENCRYPTION_KEY: Buffer.alloc(32, 1).toString("base64"),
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

type RateLimitModule = typeof import("./rate-limit");

async function loadModule(): Promise<RateLimitModule> {
  vi.resetModules();
  process.env = { ...validEnv };

  return import("./rate-limit");
}

describe("rate-limit", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  beforeEach(() => {
    slidingWindow.mockClear();
    limit.mockReset();
    redisConstructor.mockClear();
  });

  it("configures the documented windows", async () => {
    const { rateLimitSpecs } = await loadModule();

    expect(
      Object.entries(rateLimitSpecs).map(([name, spec]) => `${name} ${spec.limit}/${spec.window}`),
    ).toEqual([
      "createPost 5/10 m",
      "presignUpload 10/10 m",
      "contactByIp 10/1 h",
      "contactByListing 30/1 d",
      "listListings 200/1 m",
      "authOtp 5/10 m",
      "stream 30/1 m",
      "geocode 30/1 m",
      "viewByListing 1/24 h",
      "viewByIp 60/1 m",
      "shareByListing 5/1 h",
    ]);
  });

  it("builds every limiter with the project prefix", async () => {
    const { rateLimiters } = await loadModule();

    for (const instance of Object.values(rateLimiters)) {
      const options = (instance as unknown as { options: { prefix: string } })
        .options;

      expect(options.prefix).toBe("zafe");
    }
  });

  it("connects to Upstash with the validated environment", async () => {
    await loadModule();

    expect(redisConstructor).toHaveBeenCalledWith({
      url: "https://redis.example.com",
      token: "redis-token",
      retry: {
        retries: 0,
      },
    });
  });

  it("normalizes a successful result", async () => {
    const { enforce } = await loadModule();
    limit.mockResolvedValue({
      success: true,
      limit: 5,
      remaining: 4,
      reset: 1_700_000_000_000,
    });

    await expect(enforce("createPost", "create:1.2.3.4")).resolves.toEqual({
      ok: true,
      limit: 5,
      remaining: 4,
      reset: 1_700_000_000_000,
      degraded: false,
    });
  });

  it("normalizes a blocked result", async () => {
    const { enforce } = await loadModule();
    limit.mockResolvedValue({
      success: false,
      limit: 5,
      remaining: 0,
      reset: 1_700_000_000_000,
    });

    const result = await enforce("createPost", "create:1.2.3.4");

    expect(result.ok).toBe(false);
    expect(result.remaining).toBe(0);
    expect(result.degraded).toBe(false);
  });

  describe("fallback when the shared counter is unreachable", () => {
    it("keeps serving instead of rejecting", async () => {
      const { enforce } = await loadModule();
      limit.mockRejectedValue(new Error("redis down"));

      const result = await enforce("createPost", "create:9.9.9.9");

      expect(result.ok).toBe(true);
      expect(result.degraded).toBe(true);
      expect(result.limit).toBe(5);
    });

    it("still blocks after the local limit is reached", async () => {
      const { enforce } = await loadModule();
      limit.mockRejectedValue(new Error("redis down"));

      const results = [];
      for (let index = 0; index < 6; index += 1) {
        results.push(await enforce("createPost", "create:8.8.8.8"));
      }

      expect(results.filter((item) => item.ok)).toHaveLength(5);
      expect(results.at(-1)?.ok).toBe(false);
    });

    it("keeps separate namespaces apart", async () => {
      const { enforce } = await loadModule();
      limit.mockRejectedValue(new Error("redis down"));

      for (let index = 0; index < 5; index += 1) {
        await enforce("createPost", "create:7.7.7.7");
      }

      const blocked = await enforce("createPost", "create:7.7.7.7");
      const other = await enforce("presignUpload", "presign:7.7.7.7");

      expect(blocked.ok).toBe(false);
      expect(other.ok).toBe(true);
    });

    it("resets the local window after it expires", async () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date("2026-01-01T00:00:00.000Z"));

      const { enforce } = await loadModule();
      limit.mockRejectedValue(new Error("redis down"));

      for (let index = 0; index < 5; index += 1) {
        await enforce("createPost", "create:6.6.6.6");
      }

      expect((await enforce("createPost", "create:6.6.6.6")).ok).toBe(false);

      vi.setSystemTime(Date.now() + 10 * 60_000 + 1);

      expect((await enforce("createPost", "create:6.6.6.6")).ok).toBe(true);
    });
  });

  it("keeps ip and listing namespaces independent", async () => {
    const { rateLimitKey } = await loadModule();

    expect(rateLimitKey.contactByIp("1.2.3.4")).toBe("contact:ip:1.2.3.4");
    expect(rateLimitKey.contactByListing("abc")).toBe("contact:listing:abc");
  });

  it("reads the leftmost forwarded address as the client", async () => {
    const { getClientIp } = await loadModule();

    expect(
      getClientIp(new Headers({ "x-forwarded-for": "1.2.3.4, 5.6.7.8" })),
    ).toBe("1.2.3.4");
    expect(getClientIp(new Headers({ "x-real-ip": "9.9.9.9" }))).toBe("9.9.9.9");
    expect(getClientIp(new Headers())).toBe("unknown");
  });

  it("exposes back off headers", async () => {
    const { rateLimitHeaders } = await loadModule();

    expect(
      rateLimitHeaders({
        ok: true,
        limit: 10,
        remaining: 3,
        reset: 1_700_000_000_000,
        degraded: false,
      }),
    ).toEqual({
      "x-ratelimit-limit": "10",
      "x-ratelimit-remaining": "3",
      "x-ratelimit-reset": "1700000000000",
    });
  });
});
