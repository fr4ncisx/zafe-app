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
  UPSTASH_REDIS_REST_URL: "https://redis.example.com",
  UPSTASH_REDIS_REST_TOKEN: "redis-token",
  GEOCODER_ALLOWED_HOSTS: "photon.komoot.io",
};

const fetchMock = vi.fn();

async function loadModule(hosts = validEnv.GEOCODER_ALLOWED_HOSTS) {
  vi.resetModules();
  process.env = { ...validEnv, GEOCODER_ALLOWED_HOSTS: hosts };
  vi.stubGlobal("fetch", fetchMock);

  return import("./geocoder");
}

function photonResponse(features: unknown[]) {
  return new Response(JSON.stringify({ features }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

describe("geocoder", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    fetchMock.mockReset();
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it("maps photon features to labels and coordinates", async () => {
    const { searchAddresses } = await loadModule();
    fetchMock.mockResolvedValue(
      photonResponse([
        {
          properties: {
            name: "Santa Fe",
            street: "San Martín",
            housenumber: "1450",
            city: "Santa Fe",
            state: "Santa Fe",
          },
          geometry: { coordinates: [-60.7, -31.6333] },
        },
      ]),
    );

    const results = await searchAddresses("San Martin 1450");

    expect(results).toEqual([
      { label: "San Martín 1450, Santa Fe", lat: -31.6333, lng: -60.7 },
    ]);
  });

  it("queries the allowlisted host without an unsupported language", async () => {
    const { searchAddresses } = await loadModule();
    fetchMock.mockResolvedValue(photonResponse([]));

    await searchAddresses("Av. Argentina");

    const [url, init] = fetchMock.mock.calls[0] as [URL, RequestInit];

    expect(url.hostname).toBe("photon.komoot.io");
    expect(url.searchParams.get("q")).toBe("Av. Argentina");
    expect(url.searchParams.get("limit")).toBe("8");
    // Photon answers 400 for anything other than de, en, fr or it.
    expect(url.searchParams.get("lang")).toBeNull();
    expect((init.headers as Record<string, string>)["accept-language"]).toBe("es");
    expect(init.cache).toBe("no-store");
  });

  it("biases results towards Santa Fe", async () => {
    const { searchAddresses } = await loadModule();
    fetchMock.mockResolvedValue(photonResponse([]));

    await searchAddresses("Centro");

    const [url] = fetchMock.mock.calls[0] as [URL];

    expect(url.searchParams.get("lat")).toBe("-31.6333");
    expect(url.searchParams.get("lon")).toBe("-60.7");
    expect(url.searchParams.get("bbox")).toBe("-60.85,-31.75,-60.55,-31.50");
  });

  it("refuses to run when the host is not allowlisted", async () => {
    const { searchAddresses } = await loadModule("nominatim.openstreetmap.org");

    await expect(searchAddresses("Centro")).rejects.toThrow(
      /GEOCODER_ALLOWED_HOSTS/,
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("never builds a url from user input", async () => {
    const { searchAddresses } = await loadModule();
    fetchMock.mockResolvedValue(photonResponse([]));

    await searchAddresses(" Centro ");

    const [url] = fetchMock.mock.calls[0] as [URL];

    expect(url.origin).toBe("https://photon.komoot.io");
    expect(url.hostname).not.toContain("localhost");
  });

  it("skips features without usable coordinates", async () => {
    const { searchAddresses } = await loadModule();
    fetchMock.mockResolvedValue(
      photonResponse([
        { properties: { city: "Sin坐标" }, geometry: { coordinates: [] } },
        {
          properties: { city: "Santa Fe" },
          geometry: { coordinates: [-60.7, -31.6333] },
        },
      ]),
    );

    const results = await searchAddresses("x");

    expect(results).toHaveLength(1);
  });

  it("skips features without a label", async () => {
    const { searchAddresses } = await loadModule();
    fetchMock.mockResolvedValue(
      photonResponse([
        { properties: {}, geometry: { coordinates: [-60.7, -31.6333] } },
      ]),
    );

    expect(await searchAddresses("x")).toEqual([]);
  });

  it("caps the number of results", async () => {
    const { searchAddresses } = await loadModule();
    fetchMock.mockResolvedValue(
      photonResponse(
        Array.from({ length: 20 }, (_, index) => ({
          properties: { name: `Calle ${index}` },
          geometry: { coordinates: [-60.7 + index / 1000, -31.6333] },
        })),
      ),
    );

    expect(await searchAddresses("calle")).toHaveLength(8);
  });

  it("throws on an upstream error status", async () => {
    const { searchAddresses } = await loadModule();
    fetchMock.mockResolvedValue(new Response("nope", { status: 503 }));

    await expect(searchAddresses("Centro")).rejects.toThrow(/503/);
  });

  it("rejects an oversized upstream response", async () => {
    const { searchAddresses } = await loadModule();
    fetchMock.mockResolvedValue(
      new Response("x".repeat(300 * 1024), {
        status: 200,
        headers: { "content-length": String(300 * 1024) },
      }),
    );

    await expect(searchAddresses("Centro")).rejects.toThrow(/too large/);
  });
});
