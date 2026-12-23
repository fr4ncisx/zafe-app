import "reflect-metadata";
import { afterEach, describe, expect, it } from "bun:test";
import { NotFoundException, ServiceUnavailableException, UnauthorizedException } from "@nestjs/common";

import { encryptContact, hmacSha256Hex } from "../src/core/crypto.util";
import { apiEnvSchema } from "../src/core/env";
import { RedisService } from "../src/core/redis.service";
import { AuthService } from "../src/modules/auth/auth.service";
import { GeocodeService } from "../src/modules/geocode/geocode.service";
import { ListingsService } from "../src/modules/listings/listings.service";
import { PostsService } from "../src/modules/posts/posts.service";
import { MediaGuardService } from "../src/modules/uploads/media-guard.service";

const TEST_KEY = Buffer.alloc(32, 5).toString("base64");
const TEST_ENV = apiEnvSchema.parse({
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
  MEDIA_GUARD_TOKEN: "tok",
  GEOCODER_ALLOWED_HOSTS: "nominatim.openstreetmap.org",
  RESEND_API_KEY: "re_test_123",
  EMAIL_FROM: "Zafe <no-reply@zafe.test>",
  GOOGLE_CLIENT_ID: "gid",
  GOOGLE_CLIENT_SECRET: "gsec",
  NEXT_PUBLIC_SITE_URL: "http://127.0.0.1:3100",
});

const originalFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe("PostsService full lifecycle coverage", () => {
  const encrypted = encryptContact(TEST_KEY, "3415551234");
  const deleteHash = hmacSha256Hex(TEST_KEY, "valid-delete-token");
  const baseRow = {
    id: "11111111-1111-4111-8111-111111111111",
    type: "LOST" as const,
    status: "ACTIVE" as const,
    title: "Perro marron perdido",
    description: "Con collar azul cerca del parque",
    locationLabel: "Parque del Sur",
    locationKind: "POINT" as const,
    lat: -31.65,
    lng: -60.71,
    radiusM: null,
    photoUrl: null,
    tags: ["perro", "collar", "deadbeef"],
    revealCount: 0,
    viewCount: 1,
    shareCount: 0,
    createdAt: new Date("2026-12-22T10:00:00Z"),
    resolvedAt: null,
    category: { slug: "mascotas", label: "Mascotas" },
    userId: "owner-1",
    contactCiphertext: encrypted,
    contactKind: "WHATSAPP" as const,
    deletionTokenHash: deleteHash,
  };

  function makePrisma(overrides: Record<string, unknown> = {}) {
    return {
      $executeRaw: async () => 1,
      category: { upsert: async () => ({ id: "cat-1" }) },
      listingChange: { create: async () => ({ id: "chg-1" }) },
      listing: {
        create: async () => baseRow,
        findUnique: async () => baseRow,
        findFirst: async () => ({ id: "22222222-2222-4222-8222-222222222222", title: "Otro" }),
        update: async () => baseRow,
        updateMany: async () => ({ count: 1 }),
        delete: async () => baseRow,
        ...overrides,
      },
    } as never;
  }

  it("handles getById, getDetail (owner & guest), view, share, revealContact, resolve, and remove", async () => {
    const redis = new RedisService(TEST_ENV);
    const svc = new PostsService(makePrisma(), redis, TEST_ENV);

    const pub = await svc.getById(baseRow.id);
    expect(pub.tags).toEqual(["perro", "collar"]);

    const ownerDetail = await svc.getDetail(baseRow.id, "owner-1");
    expect(ownerDetail.isOwner).toBe(true);
    expect(ownerDetail.ownerContact?.contact).toBe("3415551234");
    expect(ownerDetail.adjacent.previous?.href).toContain("/post/");

    const guestDetail = await svc.getDetail(baseRow.id, "other-user");
    expect(guestDetail.isOwner).toBe(false);
    expect(guestDetail.ownerContact).toBeNull();

    expect(await svc.incrementView(baseRow.id)).toEqual({ ok: true });
    expect(await svc.incrementShare(baseRow.id)).toEqual({ ok: true });

    const revealed = await svc.revealContact(baseRow.id, "127.0.0.1");
    expect(revealed.contact).toBe("3415551234");

    expect(await svc.resolve(baseRow.id, "RECOVERED", "valid-delete-token")).toEqual({
      ok: true,
      status: "RESOLVED",
    });
    expect(await svc.remove(baseRow.id, undefined, "owner-1")).toEqual({ ok: true });

    await expect(svc.remove(baseRow.id, "wrong-token")).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    await expect(svc.remove(baseRow.id, undefined, "other-user")).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    await expect(svc.remove(baseRow.id, undefined, undefined)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it("throws NotFoundException when listing is missing", async () => {
    const svc = new PostsService(
      makePrisma({ findUnique: async () => null, updateMany: async () => ({ count: 0 }) }),
      new RedisService(TEST_ENV),
      TEST_ENV,
    );
    await expect(svc.getById(baseRow.id)).rejects.toBeInstanceOf(NotFoundException);
    await expect(svc.getDetail(baseRow.id)).rejects.toBeInstanceOf(NotFoundException);
    await expect(svc.incrementView(baseRow.id)).rejects.toBeInstanceOf(NotFoundException);
    await expect(svc.incrementShare(baseRow.id)).rejects.toBeInstanceOf(NotFoundException);
    await expect(svc.revealContact(baseRow.id, "1.1.1.1")).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe("ListingsService home, mine, and sitemap coverage", () => {
  it("builds home payload with tag cloud (count >= 2), categories, mine, and sitemap", async () => {
    const now = new Date("2026-12-22T10:00:00Z");
    const prisma = {
      listing: {
        count: async () => 2,
        findMany: async () => [
          {
            id: "11111111-1111-4111-8111-111111111111",
            type: "LOST",
            status: "ACTIVE",
            title: "Llaves",
            description: "Desc",
            locationLabel: "Centro",
            locationKind: "POINT",
            lat: -31.65,
            lng: -60.71,
            radiusM: null,
            photoUrl: null,
            tags: ["llaves", "centro"],
            revealCount: 0,
            viewCount: 0,
            shareCount: 0,
            createdAt: now,
            resolvedAt: null,
            updatedAt: now,
            category: { slug: "llaves", label: "Llaves" },
          },
          {
            id: "22222222-2222-4222-8222-222222222222",
            type: "LOST",
            status: "ACTIVE",
            title: "Llaves 2",
            description: "Desc",
            locationLabel: "Centro",
            locationKind: "POINT",
            lat: -31.65,
            lng: -60.71,
            radiusM: null,
            photoUrl: null,
            tags: ["llaves", "unico"],
            revealCount: 0,
            viewCount: 0,
            shareCount: 0,
            createdAt: now,
            resolvedAt: null,
            updatedAt: now,
            category: { slug: "llaves", label: "Llaves" },
          },
        ],
      },
      category: {
        findMany: async () => [{ slug: "llaves", label: "Llaves", _count: { listings: 2 } }],
      },
    } as never;

    const svc = new ListingsService(prisma);
    const home = await svc.home({ type: "LOST", order: "recent", page: 1, limit: 20, includeResolved: false });
    expect(home.tags).toEqual([{ tag: "llaves", count: 2 }]);
    expect(home.categories).toEqual([{ slug: "llaves", label: "Llaves", count: 2 }]);

    const mine = await svc.mine("user-1");
    expect(mine.items.length).toBe(2);

    const sitemap = await svc.sitemap();
    expect(sitemap.items.length).toBe(2);
  });
});

describe("AuthService, GeocodeService, and MediaGuardService success paths", () => {
  it("dispatches Resend email, exchanges Google OAuth code, and manages sessions", async () => {
    const prisma = {
      magicLinkToken: {
        create: async () => ({ id: "ml-1" }),
        findUnique: async () => ({
          id: "ml-1",
          email: "user@zafe.test",
          nextPath: "/publish",
          expiresAt: new Date(Date.now() + 60_000),
          consumedAt: null,
        }),
        updateMany: async () => ({ count: 1 }),
      },
      user: { upsert: async () => ({ id: "u-1" }) },
      userSession: {
        create: async () => ({ id: "s-1" }),
        findUnique: async () => ({
          expiresAt: new Date(Date.now() + 60_000),
          user: { id: "u-1", email: "user@zafe.test", name: "Vecino", role: "USER" },
        }),
        deleteMany: async () => ({ count: 1 }),
      },
    } as never;

    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("resend.com")) return new Response("{}", { status: 200 });
      if (url.includes("oauth2.googleapis.com")) {
        return new Response(JSON.stringify({ access_token: "at-123" }), { status: 200 });
      }
      if (url.includes("userinfo")) {
        return new Response(
          JSON.stringify({ email: "g@zafe.test", email_verified: true, name: "Google User" }),
          { status: 200 },
        );
      }
      return new Response("[]", { status: 200 });
    }) as unknown as typeof fetch;

    const auth = new AuthService(prisma, TEST_ENV);
    await auth.sendMagicLinkEmail("user@zafe.test", "http://127.0.0.1:3100/auth/callback?magic_token=x");
    const magic = await auth.exchangeMagicLink("raw-token");
    expect(magic?.nextPath).toBe("/publish");

    const google = await auth.exchangeGoogleCode("code-1", "http://127.0.0.1:3100/auth/callback", "/");
    expect(google?.sessionToken.length).toBeGreaterThan(20);

    const dev = await auth.createDevSession("/map");
    expect(dev.nextPath).toBe("/map");

    const user = await auth.readSessionUser("any-token");
    expect(user?.email).toBe("user@zafe.test");
    await auth.revokeSession("any-token");
  });

  it("returns geocoded Nominatim results and parses valid MediaGuard responses", async () => {
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("nominatim")) {
        return new Response(
          JSON.stringify([{ display_name: "San Martin 2000, Santa Fe", lat: "-31.64", lon: "-60.70" }]),
          { status: 200 },
        );
      }
      return new Response(
        JSON.stringify({
          moderation: { ok: true, reason: null, ambiguous: false },
          lines: [],
          boxes: [],
          width: 100,
          height: 100,
          elapsed_ms: 5,
        }),
        { status: 200 },
      );
    }) as unknown as typeof fetch;

    const geo = new GeocodeService(TEST_ENV, new RedisService(TEST_ENV));
    const res = await geo.search("San Martin 2000");
    expect(res.results[0]?.label).toContain("San Martin");

    const mg = new MediaGuardService(TEST_ENV);
    const analyzed = await mg.analyzeImage(new Uint8Array([1, 2, 3]), "image/png");
    expect(analyzed.moderation.ok).toBe(true);

    globalThis.fetch = (async () => new Response("not-json", { status: 200 })) as unknown as typeof fetch;
    await expect(mg.analyzeImage(new Uint8Array([1, 2, 3]), "image/png")).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
