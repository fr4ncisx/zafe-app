type CacheEntry<T> = {
  value: T;
  expiresAt: number;
};

export class BoundedMemoryCache<T> {
  private readonly maxSize: number;
  private readonly defaultTtlMs: number;
  private readonly storage: Map<string, CacheEntry<T>>;

  constructor(maxSize = 1000, defaultTtlMs = 86_400_000) {
    this.maxSize = maxSize;
    this.defaultTtlMs = defaultTtlMs;
    this.storage = new Map();
  }

  get(key: string): T | undefined {
    const entry = this.storage.get(key);
    if (!entry) return undefined;

    if (Date.now() > entry.expiresAt) {
      this.storage.delete(key);
      return undefined;
    }

    this.storage.delete(key);
    this.storage.set(key, entry);
    return entry.value;
  }

  set(key: string, value: T, ttlMs = this.defaultTtlMs): void {
    if (this.storage.has(key)) {
      this.storage.delete(key);
    } else if (this.storage.size >= this.maxSize) {
      const oldestKey = this.storage.keys().next().value;
      if (oldestKey !== undefined) {
        this.storage.delete(oldestKey);
      }
    }

    this.storage.set(key, {
      value,
      expiresAt: Date.now() + ttlMs,
    });
  }

  has(key: string): boolean {
    return this.get(key) !== undefined;
  }

  clear(): void {
    this.storage.clear();
  }

  get size(): number {
    return this.storage.size;
  }
}

export const geocodingCache = new BoundedMemoryCache<{ label: string; lat: number; lng: number }[]>(1000);
export const reverseGeocodingCache = new BoundedMemoryCache<string | null>(1000);
