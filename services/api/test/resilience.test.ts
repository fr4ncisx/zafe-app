import "reflect-metadata";
import { afterEach, describe, expect, it } from "bun:test";
import { BadRequestException, ServiceUnavailableException } from "@nestjs/common";
import type { ArgumentsHost } from "@nestjs/common";

import { apiEnvSchema, type ApiEnv } from "../src/core/env";
import { ProblemDetailsFilter } from "../src/core/problem.filter";
import { RedisService } from "../src/core/redis.service";
import { AuthService } from "../src/modules/auth/auth.service";
import { GeocodeService } from "../src/modules/geocode/geocode.service";
import { HealthController } from "../src/modules/health/health.controller";
import { MediaGuardService } from "../src/modules/uploads/media-guard.service";
import { StorageService } from "../src/modules/uploads/storage.service";

const TEST_KEY = Buffer.alloc(32, 9).toString("base64");

function makeEnv(overrides: Partial<ApiEnv> = {}): ApiEnv {
  return apiEnvSchema.parse({
    NODE_ENV: "test",
    APP_ENV: "test",
    DATABASE_URL: "postgresql://postgres:postgres@127.0.0.1:54322/postgres",
    REDIS_URL: "",
    CONTACT_ENCRYPTION_KEY: TEST_KEY,
    TOKEN_SECRET: TEST_KEY,
    OBJECT_STORAGE_ENDPOINT: "http://127.0.0.1:9000",
    OBJECT_STORAGE_ACCESS_KEY_ID: "local",
    OBJECT_STORAGE_SECRET_ACCESS_KEY: "local",
    OBJECT_STORAGE_BUCKET: "zafe-local",
    OBJECT_STORAGE_PUBLIC_BASE_URL: "http://127.0.0.1:9000/zafe-local",
    MEDIA_GUARD_URL: "http://127.0.0.1:8000",
    MEDIA_GUARD_TOKEN: "secret-token",
    GEOCODER_ALLOWED_HOSTS: "nominatim.openstreetmap.org",
    NEXT_PUBLIC_SITE_URL: "http://127.0.0.1:3100",
    ...overrides,
  });
}

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe("Staging & production env fail-fast validation", () => {
  it("rejects production config missing REDIS_URL and auth providers", () => {
    const result = apiEnvSchema.safeParse({
      NODE_ENV: "production",
      APP_ENV: "production",
      DATABASE_URL: "postgresql://postgres:postgres@127.0.0.1:54322/postgres",
      REDIS_URL: "",
      CONTACT_ENCRYPTION_KEY: TEST_KEY,
      TOKEN_SECRET: TEST_KEY,
      OBJECT_STORAGE_ENDPOINT: "http://127.0.0.1:9000",
      OBJECT_STORAGE_ACCESS_KEY_ID: "local",
      OBJECT_STORAGE_SECRET_ACCESS_KEY: "local",
      OBJECT_STORAGE_BUCKET: "zafe-local",
      OBJECT_STORAGE_PUBLIC_BASE_URL: "http://127.0.0.1:9000/zafe-local",
    });
    expect(result.success).toBe(false);
  });
});

describe("MediaGuardService fault isolation and circuit breaker", () => {
  it("retries once on network failure and converts ECONNREFUSED to 503", async () => {
    let calls = 0;
    globalThis.fetch = (async () => {
      calls += 1;
      throw new Error("ECONNREFUSED");
    }) as unknown as typeof fetch;

    const svc = new MediaGuardService(makeEnv());
    await expect(svc.analyzeImage(new Uint8Array([1, 2, 3]), "image/png")).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    expect(calls).toBe(2);
  });

  it("opens circuit breaker after 3 consecutive failures and fast-fails without calling fetch", async () => {
    let calls = 0;
    globalThis.fetch = (async () => {
      calls += 1;
      return new Response("down", { status: 503 });
    }) as unknown as typeof fetch;

    const svc = new MediaGuardService(makeEnv());
    for (let i = 0; i < 3; i += 1) {
      await expect(svc.analyzeImage(new Uint8Array([1, 2, 3]), "image/png")).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );
    }
    const callsBeforeOpen = calls;
    await expect(svc.analyzeImage(new Uint8Array([1, 2, 3]), "image/png")).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    expect(calls).toBe(callsBeforeOpen);
  });
});

describe("RedisService in-memory rate limit fallback & fail-open cache", () => {
  it("falls back to bounded in-memory rate limiting when Redis rejects", async () => {
    const svc = new RedisService(makeEnv({ REDIS_URL: "" }));
    expect(await svc.checkRateLimit("contact:ip:1", 2, 60)).toBe(true);
    expect(await svc.checkRateLimit("contact:ip:1", 2, 60)).toBe(true);
    expect(await svc.checkRateLimit("contact:ip:1", 2, 60)).toBe(false);
  });

  it("returns null on safeGet when Redis is unavailable", async () => {
    const svc = new RedisService(makeEnv({ REDIS_URL: "" }));
    expect(await svc.safeGet("geocode:v1:test")).toBeNull();
  });
});

describe("GeocodeService resilience", () => {
  it("fails open on Redis cache miss and converts Nominatim network failure to 503", async () => {
    globalThis.fetch = (async () => {
      throw new Error("ETIMEDOUT");
    }) as unknown as typeof fetch;

    const redis = new RedisService(makeEnv({ REDIS_URL: "" }));
    const geo = new GeocodeService(makeEnv(), redis);
    await expect(geo.search("San Martin 2000")).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});

describe("StorageService error mapping", () => {
  it("returns 400 BadRequestException on corrupt image bytes instead of 500", async () => {
    const storage = new StorageService(makeEnv());
    await expect(
      storage.sanitizeAndStoreWebp(new Uint8Array([0, 1, 2, 3, 4])),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});

describe("ProblemDetailsFilter 5xx logging and requestId correlation", () => {
  it("logs unhandled 5xx errors and returns RFC 7807 with instance=requestId", () => {
    const filter = new ProblemDetailsFilter();
    const logged: unknown[] = [];
    let statusCode = 0;
    const headers: Record<string, string> = {};
    let sentBody: Record<string, unknown> = {};

    const host = {
      switchToHttp: () => ({
        getRequest: () => ({
          id: "req-abc-123",
          url: "/api/posts",
          log: { error: (...args: unknown[]) => logged.push(args) },
        }),
        getResponse: () => ({
          header: (name: string, value: string) => {
            headers[name] = value;
            return {
              send: (body: Record<string, unknown>) => {
                sentBody = body;
              },
            };
          },
          status: (code: number) => {
            statusCode = code;
            return {
              header: (name: string, value: string) => {
                headers[name] = value;
                return {
                  send: (body: Record<string, unknown>) => {
                    sentBody = body;
                  },
                };
              },
            };
          },
        }),
      }),
    } as unknown as ArgumentsHost;

    filter.catch(new Error("database exploded"), host);
    expect(statusCode).toBe(500);
    expect(headers["x-request-id"]).toBe("req-abc-123");
    expect(headers["content-type"]).toBe("application/problem+json");
    expect(sentBody["instance"]).toBe("req-abc-123");
    expect(JSON.stringify(sentBody)).not.toContain("database exploded");
    expect(logged.length).toBe(1);
  });
});

describe("HealthController liveness vs readiness", () => {
  it("returns 200 on /live even when database is down", async () => {
    const controller = new HealthController(
      { isHealthy: async () => false } as never,
      { isHealthy: async () => false } as never,
    );
    expect(controller.live()).toEqual({ status: "ok", service: "zafe-api" });
    await expect(controller.check()).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});

describe("AuthService OAuth state verification", () => {
  it("verifies signed state and rejects tampered or mismatched cookie state", () => {
    const auth = new AuthService({} as never, makeEnv());
    const state = auth.createOAuthState("/publish");
    expect(auth.verifyOAuthState(state, state)).toEqual({ nextPath: "/publish" });
    expect(auth.verifyOAuthState(state, "wrong-cookie")).toBeNull();
    expect(auth.verifyOAuthState(`${state}x`, `${state}x`)).toBeNull();
  });
});
