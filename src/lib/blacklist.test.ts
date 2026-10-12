import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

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
  OBJECT_STORAGE_PUBLIC_BASE_URL: "https://cdn.example.com",
  GEOCODER_ALLOWED_HOSTS: "nominatim.openstreetmap.org",
};

type BlacklistModule = typeof import("./blacklist");

async function loadModule(): Promise<BlacklistModule> {
  vi.resetModules();
  process.env = { ...validEnv };

  return import("./blacklist");
}

describe("blacklist and strike tracking", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  beforeEach(async () => {
    const { resetLocalBlacklist } = await loadModule();
    resetLocalBlacklist();
  });

  it("starts with zero strikes and not blocked", async () => {
    const { checkBlacklist } = await loadModule();
    const id = `test-ip-${Date.now()}`;
    const status = await checkBlacklist(id);
    expect(status.blocked).toBe(false);
    if (!status.blocked) {
      expect(status.strikes).toBe(0);
    }
  });

  it("increments strikes and blocks after reaching maximum", async () => {
    const { checkBlacklist, recordNsfwStrike, MAX_NSFW_STRIKES } = await loadModule();
    const id = `test-user-${Date.now()}`;

    const strike1 = await recordNsfwStrike(id);
    expect(strike1.strikes).toBe(1);
    expect(strike1.blocked).toBe(false);

    const strike2 = await recordNsfwStrike(id);
    expect(strike2.strikes).toBe(2);
    expect(strike2.blocked).toBe(false);

    const strike3 = await recordNsfwStrike(id);
    expect(strike3.strikes).toBe(MAX_NSFW_STRIKES);
    expect(strike3.blocked).toBe(true);
    expect(strike3.blockedUntil).toBeGreaterThan(Date.now());

    const status = await checkBlacklist(id);
    expect(status.blocked).toBe(true);
    if (status.blocked) {
      expect(status.remainingSeconds).toBeGreaterThan(0);
    }
  });

  it("expires the block after six hours and resets strikes after one day", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00.000Z"));

    const {
      BLACKLIST_DURATION_MS,
      checkBlacklist,
      MAX_NSFW_STRIKES,
      recordNsfwStrike,
      STRIKES_WINDOW_SECONDS,
    } = await loadModule();
    const id = "test-user-expiry";

    await recordNsfwStrike(id);
    await recordNsfwStrike(id);
    await recordNsfwStrike(id);
    expect((await checkBlacklist(id)).blocked).toBe(true);

    vi.setSystemTime(Date.now() + BLACKLIST_DURATION_MS + 1);

    await expect(checkBlacklist(id)).resolves.toEqual({
      blocked: false,
      strikes: MAX_NSFW_STRIKES,
    });

    vi.setSystemTime(Date.now() + STRIKES_WINDOW_SECONDS * 1000);

    await expect(checkBlacklist(id)).resolves.toEqual({ blocked: false, strikes: 0 });
  });
});

