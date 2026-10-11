import "server-only";

import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

import { env } from "@/lib/env";

const redis =
  env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN
    ? new Redis({
        url: env.UPSTASH_REDIS_REST_URL,
        token: env.UPSTASH_REDIS_REST_TOKEN,
        retry: {
          retries: 0,
        },
      })
    : null;
const redisHost = env.UPSTASH_REDIS_REST_URL
  ? new URL(env.UPSTASH_REDIS_REST_URL).hostname
  : "";
const usesLocalRedisRest =
  env.NODE_ENV !== "production" &&
  (env.LOCAL_REDIS_REST === "1" ||
    ["127.0.0.1", "localhost", "[::1]"].includes(redisHost));

const localSlidingWindowScript = `
local now = tonumber(ARGV[1])
local window = tonumber(ARGV[2])
local limit = tonumber(ARGV[3])
redis.call("ZREMRANGEBYSCORE", KEYS[1], "-inf", now - window)
local count = redis.call("ZCARD", KEYS[1])
local allowed = 0
if count < limit then
  count = count + 1
  redis.call("ZADD", KEYS[1], now, tostring(now) .. ":" .. tostring(count))
  redis.call("PEXPIRE", KEYS[1], window)
  allowed = 1
end
local oldest = redis.call("ZRANGE", KEYS[1], 0, 0, "WITHSCORES")
local reset = now + window
if oldest[2] then
  reset = tonumber(oldest[2]) + window
end
return {allowed, count, reset}
`;

type Duration = `${number} ${"ms" | "s" | "m" | "h" | "d"}`;

type LimiterSpec = {
  /** Shared, cross instance limit enforced by Upstash. */
  limit: number;
  window: Duration;
  windowMs: number;
};

/**
 * Single source of truth for every limit. The Upstash limiter and the local
 * fallback both read from here, so the two can never drift apart.
 */
const SPECS = {
  /** Publishing a listing. */
  createPost: { limit: 5, window: "10 m", windowMs: 10 * 60_000 },
  /** Requesting a presigned upload URL. */
  presignUpload: { limit: 10, window: "10 m", windowMs: 10 * 60_000 },
  /** Revealing a contact by IP. */
  contactByIp: { limit: 10, window: "1 h", windowMs: 60 * 60_000 },
  /** Revealing the contact of one listing, across all IPs. */
  contactByListing: { limit: 30, window: "1 d", windowMs: 24 * 60 * 60_000 },
  /** Listing search API, generous because it is the main read path. */
  listListings: { limit: 200, window: "1 m", windowMs: 60_000 },
  /**
   * One live updates connection.
   *
   * A visitor reconnects every twenty five seconds, so the budget covers a
   * handful of tabs and a reload loop while still refusing a script that opens
   * thousands. Higher than the other reads on purpose: this one is long lived,
   * so a limit tuned for a page load would cut a legitimate visitor off.
   */
  /**
   * Asking for a sign in link.
   *
   * Per IP, and tighter than the other reads because each one costs an email and
   * reaches somebody's inbox. Supabase enforces a limit of its own on top, so this
   * is the first of two doors rather than the only one.
   */
  authOtp: { limit: 5, window: "10 m", windowMs: 10 * 60_000 },
  /**
   * One live updates connection.
   *
   * A visitor reconnects every twenty five seconds, so the budget covers a
   * handful of tabs and a reload loop while still refusing a script that opens
   * thousands. Higher than the other reads on purpose: this one is long lived,
   * so a limit tuned for a page load would cut a legitimate visitor off.
   */
  stream: { limit: 30, window: "1 m", windowMs: 60_000 },
  geocode: { limit: 30, window: "1 m", windowMs: 60_000 },
  viewByListing: { limit: 1, window: "24 h", windowMs: 24 * 60 * 60_000 },
  viewByIp: { limit: 60, window: "1 m", windowMs: 60_000 },
  shareByListing: { limit: 5, window: "1 h", windowMs: 60 * 60_000 },
} as const satisfies Record<string, LimiterSpec>;

const RELAXED = process.env.RATE_LIMIT_RELAXED === "1";

if (RELAXED) {
  console.warn(
    "[rate-limit] RATE_LIMIT_RELAXED=1 is active: rate limiting is disabled. This must never run in production.",
  );
}

export type RateLimiterName = keyof typeof SPECS;

function effectiveLimit(name: RateLimiterName): number {
  return RELAXED ? Number.MAX_SAFE_INTEGER : SPECS[name].limit;
}

function build(name: RateLimiterName) {
  if (!redis || usesLocalRedisRest) {
    return null;
  }

  const spec = SPECS[name];

  return new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(effectiveLimit(name), spec.window),
    prefix: "zafe",
    analytics: !RELAXED,
  });
}

export const rateLimiters = {
  createPost: build("createPost"),
  presignUpload: build("presignUpload"),
  contactByIp: build("contactByIp"),
  contactByListing: build("contactByListing"),
  listListings: build("listListings"),
  geocode: build("geocode"),
  authOtp: build("authOtp"),
  stream: build("stream"),
  viewByListing: build("viewByListing"),
  viewByIp: build("viewByIp"),
  shareByListing: build("shareByListing"),
} as const;

export type RateLimitResult = {
  ok: boolean;
  limit: number;
  remaining: number;
  /** Unix milliseconds when the window resets. */
  reset: number;
  /**
   * True when the shared counter was unreachable and a per instance limit was
   * applied instead. Surfaced for logs and alerts, never to the client.
   */
  degraded: boolean;
};

type Bucket = { count: number; resetAt: number };

/**
 * Per instance fallback used while Upstash is unreachable.
 *
 * The alternative is failing closed, which takes publishing offline entirely
 * during a Redis outage. This keeps the application usable and still enforces a
 * limit, weaker because it only covers this instance.
 */
const localBuckets = new Map<string, Bucket>();

const MAX_LOCAL_BUCKETS = 5_000;

function pruneLocalBuckets(now: number) {
  if (localBuckets.size < MAX_LOCAL_BUCKETS) {
    return;
  }

  for (const [key, bucket] of localBuckets) {
    if (bucket.resetAt <= now) {
      localBuckets.delete(key);
    }
  }

  // Still full of live buckets: drop the oldest insertion, which Map keeps
  // first, rather than growing without bound.
  if (localBuckets.size >= MAX_LOCAL_BUCKETS) {
    const oldest = localBuckets.keys().next();

    if (!oldest.done) {
      localBuckets.delete(oldest.value);
    }
  }
}

export function enforceLocal(
  name: RateLimiterName,
  identifier: string,
): RateLimitResult {
  const spec = SPECS[name];
  const limit = effectiveLimit(name);
  const now = Date.now();
  const key = `${name}:${identifier}`;
  const existing = localBuckets.get(key);

  if (!existing || existing.resetAt <= now) {
    pruneLocalBuckets(now);
    localBuckets.set(key, { count: 1, resetAt: now + spec.windowMs });

    return {
      ok: true,
      limit,
      remaining: Math.max(0, limit - 1),
      reset: now + spec.windowMs,
      degraded: true,
    };
  }

  existing.count += 1;

  return {
    ok: existing.count <= limit,
    limit,
    remaining: Math.max(0, limit - existing.count),
    reset: existing.resetAt,
    degraded: true,
  };
}

/** Test helper. */
export function resetLocalBuckets(): void {
  localBuckets.clear();
}

/**
 * Runs the shared limiter, falling back to the local one when Upstash cannot
 * be reached.
 */
let redisOutageUntil = 0;

export async function enforce(
  name: RateLimiterName,
  identifier: string,
): Promise<RateLimitResult> {
  if (!redis) {
    return enforceLocal(name, identifier);
  }

  const now = Date.now();
  if (now < redisOutageUntil) {
    return enforceLocal(name, identifier);
  }

  if (usesLocalRedisRest) {
    const spec = SPECS[name];
    try {
      const [allowed, count, reset] = await redis.eval<
        [string, string, string],
        [number, number, number]
      >(
        localSlidingWindowScript,
        [`zafe:${name}:${identifier}`],
        [String(now), String(spec.windowMs), String(effectiveLimit(name))],
      );

      return {
        ok: allowed === 1,
        limit: effectiveLimit(name),
        remaining: Math.max(0, effectiveLimit(name) - count),
        reset,
        degraded: false,
      };
    } catch {
      redisOutageUntil = Date.now() + 30_000;
      return enforceLocal(name, identifier);
    }
  }

  const limiter = rateLimiters[name];
  if (!limiter) {
    return enforceLocal(name, identifier);
  }

  try {
    const { success, limit, remaining, reset } = await limiter.limit(identifier);

    return { ok: success, limit, remaining, reset, degraded: false };
  } catch {
    redisOutageUntil = Date.now() + 30_000;
    return enforceLocal(name, identifier);
  }
}

/**
 * Client IP from the edge. The leftmost entry of x-forwarded-for is the
 * original client as seen by the first proxy.
 */
export function getClientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");

  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();

    if (first) {
      return first;
    }
  }

  return headers.get("x-real-ip")?.trim() || "unknown";
}

export const rateLimitKey = {
  post: (ip: string) => `create:${ip}`,
  presign: (ip: string) => `presign:${ip}`,
  contactByIp: (ip: string) => `contact:ip:${ip}`,
  contactByListing: (listingId: string) => `contact:listing:${listingId}`,
  listListings: (ip: string) => `list:${ip}`,
  geocode: (ip: string) => `geocode:${ip}`,
  authOtp: (ip: string) => `auth-otp:${ip}`,
  stream: (ip: string) => `stream:${ip}`,
  viewByListing: (listingId: string, ip: string) => `view:listing:${listingId}:${ip}`,
  viewByIp: (ip: string) => `view:ip:${ip}`,
  shareByListing: (listingId: string, ip: string) => `share:listing:${listingId}:${ip}`,
} as const;

/** Response headers that let clients back off politely. */
export function rateLimitHeaders(
  result: RateLimitResult,
): Record<string, string> {
  return {
    "x-ratelimit-limit": String(result.limit),
    "x-ratelimit-remaining": String(result.remaining),
    "x-ratelimit-reset": String(result.reset),
  };
}

export const rateLimitSpecs = SPECS;
