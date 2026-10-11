import "server-only";

import { Redis } from "@upstash/redis";
import { env } from "@/lib/env";
import { getClientIp } from "@/lib/rate-limit";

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

export const BLACKLIST_DURATION_SECONDS = 6 * 60 * 60;
export const BLACKLIST_DURATION_MS = BLACKLIST_DURATION_SECONDS * 1000;
export const STRIKES_WINDOW_SECONDS = 24 * 60 * 60;
export const MAX_NSFW_STRIKES = 3;

type LocalEntry = {
  strikes: number;
  strikesResetAt: number;
  blockedUntil: number;
};

const localRegistry = new Map<string, LocalEntry>();

function cleanLocalRegistry(now: number): void {
  for (const [key, value] of localRegistry) {
    if (value.blockedUntil <= now && value.strikesResetAt <= now) {
      localRegistry.delete(key);
    }
  }
}

export type BlacklistStatus =
  | { blocked: false; strikes: number }
  | { blocked: true; blockedUntil: number; remainingSeconds: number };

export async function checkBlacklist(identifier: string): Promise<BlacklistStatus> {
  const now = Date.now();
  const blockKey = `blacklist:${identifier}`;

  const ttlSeconds = redis ? await redis.ttl(blockKey).catch(() => -1) : -1;
  if (ttlSeconds > 0) {
    return {
      blocked: true,
      blockedUntil: now + ttlSeconds * 1000,
      remainingSeconds: ttlSeconds,
    };
  }

  const local = localRegistry.get(identifier);
  if (local && local.blockedUntil > now) {
    const remainingSeconds = Math.ceil((local.blockedUntil - now) / 1000);
    return {
      blocked: true,
      blockedUntil: local.blockedUntil,
      remainingSeconds,
    };
  }

  const strikeKey = `nsfw:strikes:${identifier}`;
  const strikesVal = redis
    ? await redis.get<number>(strikeKey).catch(() => undefined)
    : undefined;
  if (strikesVal !== undefined) {
    return {
      blocked: false,
      strikes: typeof strikesVal === "number" ? strikesVal : 0,
    };
  }

  if (local && local.strikesResetAt > now) {
    return {
      blocked: false,
      strikes: local.strikes,
    };
  }

  return {
    blocked: false,
    strikes: 0,
  };
}

export type RecordStrikeResult = {
  strikes: number;
  blocked: boolean;
  blockedUntil?: number;
};

function recordLocalStrike(identifier: string, now: number): RecordStrikeResult {
  cleanLocalRegistry(now);
  let local = localRegistry.get(identifier);
  if (!local || local.strikesResetAt <= now) {
    local = {
      strikes: 1,
      strikesResetAt: now + STRIKES_WINDOW_SECONDS * 1000,
      blockedUntil: 0,
    };
  } else {
    local.strikes += 1;
  }

  if (local.strikes >= MAX_NSFW_STRIKES) {
    local.blockedUntil = now + BLACKLIST_DURATION_MS;
    localRegistry.set(identifier, local);
    return {
      strikes: local.strikes,
      blocked: true,
      blockedUntil: local.blockedUntil,
    };
  }

  localRegistry.set(identifier, local);
  return {
    strikes: local.strikes,
    blocked: false,
  };
}

export async function recordNsfwStrike(identifier: string): Promise<RecordStrikeResult> {
  const now = Date.now();
  const strikeKey = `nsfw:strikes:${identifier}`;
  const blockKey = `blacklist:${identifier}`;

  if (redis) {
    try {
      const strikes = await redis.incr(strikeKey);
      if (strikes === 1) {
        await redis.expire(strikeKey, STRIKES_WINDOW_SECONDS);
      }

      if (strikes >= MAX_NSFW_STRIKES) {
        await redis.set(blockKey, "1", { ex: BLACKLIST_DURATION_SECONDS });
        return {
          strikes,
          blocked: true,
          blockedUntil: now + BLACKLIST_DURATION_MS,
        };
      }

      return {
        strikes,
        blocked: false,
      };
    } catch {
      return recordLocalStrike(identifier, now);
    }
  }

  return recordLocalStrike(identifier, now);
}

export function getClientIdentifiers(request: Request, userId?: string | null): string[] {
  const ip = getClientIp(request.headers);
  const identifiers = [`ip:${ip}`];
  if (userId) {
    identifiers.push(`user:${userId}`);
  }
  return identifiers;
}

export async function isRequestBlacklisted(request: Request, userId?: string | null): Promise<BlacklistStatus> {
  const identifiers = getClientIdentifiers(request, userId);
  for (const id of identifiers) {
    const status = await checkBlacklist(id);
    if (status.blocked) {
      return status;
    }
  }
  return { blocked: false, strikes: 0 };
}

export function resetLocalBlacklist(): void {
  localRegistry.clear();
}
