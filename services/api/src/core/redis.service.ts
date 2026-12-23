import { Injectable, type OnModuleDestroy } from "@nestjs/common";
import Redis from "ioredis";

import type { ApiEnv } from "./env";

const MAX_FALLBACK_KEYS = 2_000;

@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly client: Redis | null;
  private readonly fallbackBuckets = new Map<string, { count: number; expiresAt: number }>();

  constructor(env: ApiEnv) {
    this.client = env.REDIS_URL
      ? new Redis(env.REDIS_URL, {
          maxRetriesPerRequest: 2,
          connectTimeout: 5_000,
          lazyConnect: true,
        })
      : null;
  }

  get instance(): Redis | null {
    return this.client;
  }

  async isHealthy(): Promise<boolean> {
    if (!this.client) return true;
    try {
      const pong = await this.client.ping();
      return pong === "PONG";
    } catch {
      return false;
    }
  }

  async safeGet(key: string): Promise<string | null> {
    if (!this.client) return null;
    try {
      return await this.client.get(key);
    } catch {
      return null;
    }
  }

  async safeSet(key: string, value: string, ttlSeconds: number): Promise<void> {
    if (!this.client) return;
    try {
      await this.client.set(key, value, "EX", ttlSeconds);
    } catch {
      return;
    }
  }

  async checkRateLimit(key: string, limit: number, windowSeconds: number): Promise<boolean> {
    if (this.client) {
      try {
        const count = await this.client.incr(key);
        if (count === 1) {
          await this.client.expire(key, windowSeconds);
        }
        return count <= limit;
      } catch {
        return this.checkFallbackRateLimit(key, limit, windowSeconds);
      }
    }
    return this.checkFallbackRateLimit(key, limit, windowSeconds);
  }

  private checkFallbackRateLimit(key: string, limit: number, windowSeconds: number): boolean {
    const now = Date.now();
    const existing = this.fallbackBuckets.get(key);
    if (!existing || existing.expiresAt <= now) {
      if (this.fallbackBuckets.size >= MAX_FALLBACK_KEYS) {
        const oldestKey = this.fallbackBuckets.keys().next().value;
        if (oldestKey) this.fallbackBuckets.delete(oldestKey);
      }
      this.fallbackBuckets.set(key, { count: 1, expiresAt: now + windowSeconds * 1000 });
      return 1 <= limit;
    }
    existing.count += 1;
    return existing.count <= limit;
  }

  async onModuleDestroy(): Promise<void> {
    if (this.client) {
      await this.client.quit().catch(() => {
        this.client?.disconnect();
      });
    }
  }
}
