import { describe, expect, it } from "vitest";
import { BoundedMemoryCache } from "./geocoder-cache";

describe("BoundedMemoryCache", () => {
  it("stores and retrieves cached values", () => {
    const cache = new BoundedMemoryCache<string>(5, 10_000);
    cache.set("key1", "value1");

    expect(cache.get("key1")).toBe("value1");
    expect(cache.has("key1")).toBe(true);
    expect(cache.get("non-existent")).toBeUndefined();
  });

  it("evicts oldest entry when reaching maxSize", () => {
    const cache = new BoundedMemoryCache<number>(3, 10_000);
    cache.set("a", 1);
    cache.set("b", 2);
    cache.set("c", 3);

    expect(cache.size).toBe(3);

    cache.set("d", 4);

    expect(cache.size).toBe(3);
    expect(cache.get("a")).toBeUndefined();
    expect(cache.get("b")).toBe(2);
    expect(cache.get("c")).toBe(3);
    expect(cache.get("d")).toBe(4);
  });

  it("promotes accessed keys in LRU order", () => {
    const cache = new BoundedMemoryCache<number>(3, 10_000);
    cache.set("a", 1);
    cache.set("b", 2);
    cache.set("c", 3);

    cache.get("a");

    cache.set("d", 4);

    expect(cache.get("b")).toBeUndefined();
    expect(cache.get("a")).toBe(1);
    expect(cache.get("c")).toBe(3);
    expect(cache.get("d")).toBe(4);
  });

  it("respects expiration TTL", async () => {
    const cache = new BoundedMemoryCache<string>(5, 20);
    cache.set("expiring", "now", 20);

    expect(cache.get("expiring")).toBe("now");

    await new Promise((resolve) => setTimeout(resolve, 35));

    expect(cache.get("expiring")).toBeUndefined();
    expect(cache.has("expiring")).toBe(false);
  });

  it("clears storage cleanly", () => {
    const cache = new BoundedMemoryCache<string>(5, 10_000);
    cache.set("x", "1");
    cache.set("y", "2");
    expect(cache.size).toBe(2);

    cache.clear();
    expect(cache.size).toBe(0);
    expect(cache.get("x")).toBeUndefined();
  });
});
