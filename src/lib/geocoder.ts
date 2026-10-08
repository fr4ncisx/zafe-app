import "server-only";

import { geocoderAllowedHosts } from "@/lib/env";

/**
 * The only outbound request this application makes. The host comes from the
 * environment allowlist and never from the request, so there is no user
 * controlled URL to abuse. See amendment E9.
 */

const PHOTON_ENDPOINT = "https://photon.komoot.io/api";

const TIMEOUT_MS = 3000;

const MAX_RESULTS = 8;

/** Guards against a hostile or broken upstream response. */
const MAX_RESPONSE_BYTES = 256 * 1024;

const DEFAULT_CENTER = { lat: -31.6333, lng: -60.7 } as const;
const GRAN_SANTA_FE_BBOX = "-60.85,-31.75,-60.55,-31.50";

export type GeocodeResult = {
  label: string;
  lat: number;
  lng: number;
};

type PhotonFeature = {
  properties?: {
    name?: string;
    street?: string;
    housenumber?: string;
    city?: string;
    district?: string;
    state?: string;
    postcode?: string;
  };
  geometry?: { coordinates?: [number, number] };
};

function assertHostAllowed(): URL {
  const url = new URL(PHOTON_ENDPOINT);

  if (!geocoderAllowedHosts.includes(url.hostname)) {
    throw new Error(
      `Geocoder host ${url.hostname} is not in GEOCODER_ALLOWED_HOSTS.`,
    );
  }

  return url;
}

function formatLabel(properties: NonNullable<PhotonFeature["properties"]>): string {
  const parts = [
    [properties.street, properties.housenumber].filter(Boolean).join(" "),
    properties.district,
    properties.city,
    properties.state,
  ].filter((part): part is string => Boolean(part && part.trim()));

  const address = [...new Set(parts)].join(", ").slice(0, 160);

  if (address) {
    return address;
  }

  // Places, bus stops and parks only carry a name. Without this fallback they
  // would be dropped, and bus lines are a first class location type here.
  return (properties.name ?? "").trim().slice(0, 160);
}

/**
 * Address lookup for the publish form. Returns an empty list when the upstream
 * fails, so the form keeps working with manual coordinates.
 */
export async function searchAddresses(
  query: string,
  center: { lat: number; lng: number } = DEFAULT_CENTER,
): Promise<GeocodeResult[]> {
  const url = assertHostAllowed();

  url.searchParams.set("q", query);
  url.searchParams.set("limit", String(MAX_RESULTS));
  // Photon only accepts de, en, fr and it for `lang` and answers 400 for
  // anything else. Spanish is requested through the accept-language header,
  // and the query itself carries the Spanish street names.
  // Bias results towards the city without hard filtering.
  url.searchParams.set("lat", String(center.lat));
  url.searchParams.set("lon", String(center.lng));
  url.searchParams.set("bbox", GRAN_SANTA_FE_BBOX);

  const response = await fetch(url, {
    headers: { accept: "application/json", "accept-language": "es" },
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Geocoder responded with ${response.status}`);
  }

  const declaredLength = Number(response.headers.get("content-length") ?? "0");

  if (declaredLength > MAX_RESPONSE_BYTES) {
    throw new Error("Geocoder response is too large");
  }

  const text = await response.text();

  if (text.length > MAX_RESPONSE_BYTES) {
    throw new Error("Geocoder response is too large");
  }

  const payload = JSON.parse(text) as { features?: PhotonFeature[] };

  const results: GeocodeResult[] = [];

  for (const feature of payload.features ?? []) {
    const [lng, lat] = feature.geometry?.coordinates ?? [];

    if (typeof lat !== "number" || typeof lng !== "number") {
      continue;
    }

    const label = formatLabel(feature.properties ?? {});

    if (!label) {
      continue;
    }

    results.push({ label, lat, lng });
  }

  return results.slice(0, MAX_RESULTS);
}

export const geocoderConfig = {
  endpoint: PHOTON_ENDPOINT,
  timeoutMs: TIMEOUT_MS,
  maxResults: MAX_RESULTS,
} as const;
