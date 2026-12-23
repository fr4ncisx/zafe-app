import "reflect-metadata";

import fastifyCookie from "@fastify/cookie";
import { APP_FILTER } from "@nestjs/core";
import { FastifyAdapter, type NestFastifyApplication } from "@nestjs/platform-fastify";
import { Test } from "@nestjs/testing";
import { afterAll, beforeAll, describe, expect, it } from "bun:test";

import { API_ENV, CoreModule } from "../src/core/core.module";
import { decryptContact, encryptContact, hmacSha256Hex, safeEqualHex } from "../src/core/crypto.util";
import { parseApiEnv } from "../src/core/env";
import { PrismaService } from "../src/core/prisma.service";
import { ProblemDetailsFilter } from "../src/core/problem.filter";
import { RedisService } from "../src/core/redis.service";
import { AuthModule } from "../src/modules/auth/auth.module";
import { SESSION_COOKIE_NAME } from "../src/modules/auth/auth.types";
import { HealthModule } from "../src/modules/health/health.module";
import { ListingsModule } from "../src/modules/listings/listings.module";
import { ModerationModule } from "../src/modules/moderation/moderation.module";
import { PostsModule } from "../src/modules/posts/posts.module";

const TEST_KEY = "MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=";
const TEST_TOKEN_SECRET = "YWJjZGVmMDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODk=";

const testEnv = parseApiEnv({
  NODE_ENV: "test",
  DATABASE_URL: "postgresql://postgres:postgres@127.0.0.1:54322/postgres?schema=public",
  REDIS_URL: "",
  CONTACT_ENCRYPTION_KEY: TEST_KEY,
  TOKEN_SECRET: TEST_TOKEN_SECRET,
  OBJECT_STORAGE_ENDPOINT: "http://127.0.0.1:9000",
  OBJECT_STORAGE_REGION: "us-east-1",
  OBJECT_STORAGE_ACCESS_KEY_ID: "ZAFELOCAL",
  OBJECT_STORAGE_SECRET_ACCESS_KEY: "zafe-local-only-password",
  OBJECT_STORAGE_BUCKET: "zafe-local",
  OBJECT_STORAGE_PUBLIC_BASE_URL: "http://127.0.0.1:9000/zafe-local",
  GEOCODER_ALLOWED_HOSTS: "nominatim.openstreetmap.org",
});

describe("crypto.util", () => {
  it("encrypts and decrypts contact values with AES-256-GCM", () => {
    const cipher = encryptContact(TEST_KEY, "+54 9 342 555-1234");
    expect(cipher.startsWith("v1:")).toBe(true);
    expect(decryptContact(TEST_KEY, cipher)).toBe("+54 9 342 555-1234");
  });

  it("compares HMAC digests in constant time", () => {
    const a = hmacSha256Hex(TEST_TOKEN_SECRET, "session:abc");
    const b = hmacSha256Hex(TEST_TOKEN_SECRET, "session:abc");
    const c = hmacSha256Hex(TEST_TOKEN_SECRET, "session:xyz");
    expect(safeEqualHex(a, b)).toBe(true);
    expect(safeEqualHex(a, c)).toBe(false);
  });
});

describe("NestJS + Fastify HTTP surface", () => {
  let app: NestFastifyApplication;
  let dbHealthy = true;

  let sessionRole: "USER" | "MODERATOR" = "USER";

  const prismaStub = {
    isHealthy: async () => dbHealthy,
    $executeRaw: async () => 1,
    $queryRaw: async () => [],
    listing: {
      count: async () => 1,
      create: async (args: { data: Record<string, unknown> }) => ({
        id: "22222222-2222-4222-8222-222222222222",
        ...args.data,
        revealCount: 0,
        viewCount: 0,
        shareCount: 0,
        createdAt: new Date("2026-12-22T12:00:00Z"),
        resolvedAt: null,
        category: null,
      }),
      findMany: async () => [
        {
          id: "11111111-1111-4111-8111-111111111111",
          type: "LOST",
          status: "ACTIVE",
          title: "Mochila negra",
          description: "Perdida en el parque",
          locationLabel: "Parque del Sur",
          locationKind: "POINT",
          lat: -31.653,
          lng: -60.71,
          radiusM: null,
          photoUrl: null,
          tags: ["mochila"],
          revealCount: 0,
          viewCount: 0,
          shareCount: 0,
          createdAt: new Date("2026-12-22T10:00:00Z"),
          resolvedAt: null,
          category: { slug: "mochila", label: "Mochila" },
        },
      ],
      findFirst: async () => null,
      findUnique: async () => null,
      updateMany: async () => ({ count: 0 }),
    },
    userSession: {
      findUnique: async ({ where }: { where: { tokenHash: string } }) => {
        const expected = hmacSha256Hex(TEST_TOKEN_SECRET, "session:valid-session");
        if (where.tokenHash !== expected) return null;
        return {
          expiresAt: new Date(Date.now() + 60_000),
          user: {
            id: "33333333-3333-4333-8333-333333333333",
            email: "user@zafe.test",
            name: "Vecino",
            role: sessionRole,
          },
        };
      },
      deleteMany: async () => ({ count: 0 }),
    },
    magicLinkToken: {
      create: async () => ({ id: "ml-1" }),
      findUnique: async () => null,
    },
    photoModerationReview: {
      findUnique: async () => ({ id: "44444444-4444-4444-8444-444444444444", status: "PENDING" }),
      update: async ({ data }: { data: { status: string; reviewedAt: Date } }) => ({
        id: "44444444-4444-4444-8444-444444444444",
        status: data.status,
        reviewedAt: data.reviewedAt,
      }),
    },
  };

  const redisStub = {
    isHealthy: async () => true,
    checkRateLimit: async () => true,
    instance: null,
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [CoreModule, HealthModule, AuthModule, ListingsModule, ModerationModule, PostsModule],
      providers: [{ provide: APP_FILTER, useClass: ProblemDetailsFilter }],
    })
      .overrideProvider(API_ENV)
      .useValue(testEnv)
      .overrideProvider(PrismaService)
      .useValue(prismaStub)
      .overrideProvider(RedisService)
      .useValue(redisStub)
      .compile();

    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
    await app.register(fastifyCookie);
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it("GET /api/health returns 200 when dependencies are healthy", async () => {
    dbHealthy = true;
    const res = await app.inject({ method: "GET", url: "/api/health" });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({
      status: "ok",
      service: "zafe-api",
      database: "ok",
      redis: "ok",
    });
  });

  it("GET /api/health returns 503 RFC 7807 problem+json when DB is down", async () => {
    dbHealthy = false;
    const res = await app.inject({ method: "GET", url: "/api/health" });
    expect(res.statusCode).toBe(503);
    expect(res.headers["content-type"]).toContain("application/problem+json");
    expect(res.json().status).toBe(503);
    dbHealthy = true;
  });

  it("GET /api/listings returns paginated public notices", async () => {
    const res = await app.inject({ method: "GET", url: "/api/listings?type=LOST&limit=10" });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.items).toHaveLength(1);
    expect(body.items[0].title).toBe("Mochila negra");
    expect(body.nextCursor).toBeNull();
  });

  it("GET /api/listings rejects invalid query parameters with 400 problem+json", async () => {
    const res = await app.inject({ method: "GET", url: "/api/listings?limit=999" });
    expect(res.statusCode).toBe(400);
    expect(res.headers["content-type"]).toContain("application/problem+json");
    expect(res.json().errors.limit).toBeDefined();
  });

  it("GET /api/auth/session rejects unauthenticated requests with 401", async () => {
    const res = await app.inject({ method: "GET", url: "/api/auth/session" });
    expect(res.statusCode).toBe(401);
    expect(res.headers["content-type"]).toContain("application/problem+json");
  });

  it("GET /api/posts/:id rejects malformed UUID with 400", async () => {
    const res = await app.inject({ method: "GET", url: "/api/posts/not-a-uuid" });
    expect(res.statusCode).toBe(400);
    expect(res.headers["content-type"]).toContain("application/problem+json");
  });

  it("POST /api/auth/otp validates email and returns 200", async () => {
    const bad = await app.inject({
      method: "POST",
      url: "/api/auth/otp",
      payload: { email: "invalid" },
    });
    expect(bad.statusCode).toBe(400);

    const ok = await app.inject({
      method: "POST",
      url: "/api/auth/otp",
      payload: { email: "vecino@zafe.test", next: "/my-listings" },
    });
    expect(ok.statusCode).toBe(200);
    expect(ok.json().ok).toBe(true);
  });

  it("POST /api/posts creates a listing and sets zafe_pending_token cookie", async () => {
    sessionRole = "USER";
    const res = await app.inject({
      method: "POST",
      url: "/api/posts",
      cookies: { [SESSION_COOKIE_NAME]: "valid-session" },
      payload: {
        type: "LOST",
        title: "Llaves con llavero azul",
        description: "Tres llaves y control de porton perdidos en el centro",
        locationLabel: "Peatonal San Martin, Santa Fe",
        lat: -31.646,
        lng: -60.706,
        contact: "+54 9 342 555-9999",
      },
    });
    expect(res.statusCode).toBe(201);
    expect(res.json().id).toBe("22222222-2222-4222-8222-222222222222");
    expect(String(res.headers["set-cookie"])).toContain("zafe_pending_token=");
  });

  it("PATCH /api/moderation/photos/:id enforces MODERATOR/ADMIN role", async () => {
    sessionRole = "USER";
    const forbidden = await app.inject({
      method: "PATCH",
      url: "/api/moderation/photos/44444444-4444-4444-8444-444444444444",
      cookies: { [SESSION_COOKIE_NAME]: "valid-session" },
      payload: { decision: "APPROVED" },
    });
    expect(forbidden.statusCode).toBe(403);

    sessionRole = "MODERATOR";
    const allowed = await app.inject({
      method: "PATCH",
      url: "/api/moderation/photos/44444444-4444-4444-8444-444444444444",
      cookies: { [SESSION_COOKIE_NAME]: "valid-session" },
      payload: { decision: "APPROVED" },
    });
    expect(allowed.statusCode).toBe(200);
    expect(allowed.json().status).toBe("APPROVED");
  });
});
