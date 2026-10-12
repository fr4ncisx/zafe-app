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
  GEOCODER_ALLOWED_HOSTS: "nominatim.openstreetmap.org",
};

const fetchMock = vi.fn();

async function loadModule(hosts = validEnv.GEOCODER_ALLOWED_HOSTS) {
  vi.resetModules();
  process.env = { ...validEnv, GEOCODER_ALLOWED_HOSTS: hosts };
  vi.stubGlobal("fetch", fetchMock);

  return import("./geocoder");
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

  it("resolves Santa Fe streets locally without external network call", async () => {
    const { searchAddresses } = await loadModule();
    const results = await searchAddresses("San Martin 1800");

    expect(results.length).toBeGreaterThan(0);
    expect(results[0].label).toContain("San Martín 1800");
    expect(results[0].lat).toBeLessThan(-31.55);
    expect(results[0].lng).toBeGreaterThan(-60.85);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("resolves prefix queries locally in zero milliseconds", async () => {
    const { searchAddresses } = await loadModule();
    const results = await searchAddresses("cast");

    expect(results.length).toBeGreaterThan(0);
    expect(results.some((r) => r.label.includes("Castelli"))).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("resolves Parana and coastal queries locally", async () => {
    const { searchAddresses } = await loadModule();
    const paranaResults = await searchAddresses("Ramirez");

    expect(paranaResults.length).toBeGreaterThan(0);
    expect(paranaResults[0].label).toContain("Avenida Francisco Ramírez, Paraná");
    expect(paranaResults[0].lng).toBeGreaterThan(-60.55);

    const zapallosResults = await searchAddresses("Zapallos");
    expect(zapallosResults.length).toBeGreaterThan(0);
    expect(zapallosResults[0].label).toContain("Los Zapallos");
    expect(zapallosResults[0].lat).toBeLessThan(-31.42);

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("serves subsequent identical queries directly from bounded memory cache", async () => {
    const { searchAddresses } = await loadModule();
    fetchMock.mockImplementation(
      () =>
        Promise.resolve(
          new Response(
            JSON.stringify([
              {
                lat: "-31.6333",
                lon: "-60.7000",
                address: { road: "Calle Desconocida", city: "Santa Fe" },
              },
            ]),
            { status: 200, headers: { "content-type": "application/json" } },
          ),
        ),
    );

    const first = await searchAddresses("Calle Desconocida Para Cache");
    const second = await searchAddresses("Calle Desconocida Para Cache");

    expect(first).toEqual(second);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("falls back to Nominatim when not present in local street index", async () => {
    const { searchAddresses } = await loadModule();
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify([
          {
            lat: "-31.6333",
            lon: "-60.7000",
            address: {
              road: "Calle Desconocida",
              city: "Santa Fe",
            },
          },
        ]),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );

    const results = await searchAddresses("Calle Desconocida Extraordinaria");

    expect(results.length).toBe(1);
    expect(results[0].label).toContain("Calle Desconocida");
    expect(fetchMock).toHaveBeenCalled();
    const [url] = fetchMock.mock.calls[0] as [URL];
    expect(url.hostname).toBe("nominatim.openstreetmap.org");
    expect(url.searchParams.get("bounded")).toBe("1");
  });

  it("refuses to run when host is not allowlisted", async () => {
    const { searchAddresses } = await loadModule("other.host.com");

    await expect(searchAddresses("Cualquier calle")).rejects.toThrow(
      /GEOCODER_ALLOWED_HOSTS/,
    );
  });

  it("performs reverse geocoding via Nominatim", async () => {
    const { reverseGeocode } = await loadModule();
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          address: {
            road: "Bulevar Gálvez",
            house_number: "1250",
            neighbourhood: "Candioti Norte",
            city: "Santa Fe",
          },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );

    const label = await reverseGeocode(-31.6374, -60.6944);

    expect(label).toContain("Bulevar Gálvez 1250");
    expect(label).toContain("Santa Fe");
  });

  it("falls back to human label when reverse geocode fails", async () => {
    const { reverseGeocode } = await loadModule();
    fetchMock.mockRejectedValue(new Error("Network failed"));

    const label = await reverseGeocode(-31.65, -60.7);

    expect(label).toBe("Ubicación en Santa Fe");
  });

  it("sanitizes Ex-Plaza España into Centro and cleans plaza names", async () => {
    const { reverseGeocode } = await loadModule();
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          name: 'Plaza "Colón"',
          address: {
            road: 'Plaza "Colón"',
            suburb: "Ex-Plaza España",
            city: "Santa Fe",
          },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );

    const label = await reverseGeocode(-31.6469, -60.704);

    expect(label).not.toContain("Ex-Plaza España");
    expect(label).toContain("Plaza Colón");
    expect(label).toContain("Centro");
  });

  it("corrects cross-snapped San Martín to San Jerónimo and fixes Barrio Sur", async () => {
    const { reverseGeocode } = await loadModule();
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          name: "Instituto Superior Particular Incorporado 4033",
          address: {
            road: "San Martín",
            house_number: "1540",
            suburb: "Pedro Candioti Sud",
            city: "Santa Fe",
          },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );

    const label = await reverseGeocode(-31.6585, -60.7093);

    expect(label).toContain("San Jerónimo");
    expect(label).not.toContain("San Martín");
    expect(label).toContain("Barrio Sur");
    expect(label).not.toContain("Pedro Candioti Sud");
  });

  it("sanitizes Plaza España park address and removes Ex-Plaza España", async () => {
    const { reverseGeocode } = await loadModule();
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          name: "Anfiteatro",
          address: {
            park: "Plaza España",
            suburb: "Ex-Plaza España",
            city: "Santa Fe",
          },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );

    const label = await reverseGeocode(-31.6423, -60.7024);

    expect(label).not.toContain("Ex-Plaza España");
    expect(label).toContain("Plaza España");
    expect(label).toContain("Centro");
  });

  it("formats Nominatim search results for parks without road", async () => {
    const { searchAddresses } = await loadModule();
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify([
          {
            lat: "-31.6469",
            lon: "-60.7040",
            address: {
              park: 'Plaza "Colón"',
              suburb: "Ex-Plaza España",
              city: "Santa Fe",
            },
          },
        ]),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );

    const results = await searchAddresses("Plaza Colon Desconocida");

    expect(results.length).toBe(1);
    expect(results[0].label).toContain("Plaza Colón");
    expect(results[0].label).toContain("Centro");
    expect(results[0].label).not.toContain("Ex-Plaza España");
  });
});

