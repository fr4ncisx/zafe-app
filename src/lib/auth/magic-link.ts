import "server-only";

import { randomBytes } from "node:crypto";
import { Redis } from "@upstash/redis";

import { env } from "@/lib/env";
import { signJwtPayload, verifyJwtPayload } from "./jwt";

const redis =
  env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN
    ? new Redis({
        url: env.UPSTASH_REDIS_REST_URL,
        token: env.UPSTASH_REDIS_REST_TOKEN,
        retry: { retries: 0 },
      })
    : null;

export const MAGIC_LINK_TTL_SECONDS = 15 * 60;
const inMemoryNonces = new Set<string>();

export type MagicLinkPayload = {
  email: string;
  next?: string;
  nonce: string;
  purpose: "magic-link";
  iat: number;
  exp: number;
};

export async function createMagicToken(
  email: string,
  next?: string,
): Promise<string> {
  const nonce = randomBytes(16).toString("hex");
  const nowSec = Math.floor(Date.now() / 1000);

  const payload: MagicLinkPayload = {
    email: email.toLowerCase().trim(),
    next: next && next.startsWith("/") && !next.startsWith("//") ? next : undefined,
    nonce,
    purpose: "magic-link",
    iat: nowSec,
    exp: nowSec + MAGIC_LINK_TTL_SECONDS,
  };

  if (redis) {
    await redis.set(`zafe:magic:${nonce}`, "1", { ex: MAGIC_LINK_TTL_SECONDS }).catch(() => {});
  } else {
    inMemoryNonces.add(nonce);
  }

  return signJwtPayload(payload, env.TOKEN_SECRET);
}

export async function consumeMagicToken(
  token: string,
): Promise<{ email: string; next?: string } | null> {
  const payload = verifyJwtPayload<MagicLinkPayload>(token, env.TOKEN_SECRET);
  if (!payload || payload.purpose !== "magic-link" || !payload.email || !payload.nonce) {
    return null;
  }

  if (redis) {
    const deleted = await redis.del(`zafe:magic:${payload.nonce}`).catch(() => 0);
    if (deleted !== 1) {
      return null;
    }
  } else {
    if (!inMemoryNonces.has(payload.nonce)) {
      return null;
    }
    inMemoryNonces.delete(payload.nonce);
  }

  return { email: payload.email, next: payload.next };
}

