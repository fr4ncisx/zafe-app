import "server-only";

import santaFeStreetsData from "@/data/streets/santa-fe-streets.json";
import { geocoderAllowedHosts } from "@/lib/env";
import { geocodingCache, reverseGeocodingCache } from "@/lib/geocoder-cache";

const NOMINATIM_ENDPOINT = "https://nominatim.openstreetmap.org";

const TIMEOUT_MS = 2500;

const MAX_RESULTS = 8;

const CACHE_TTL_MS = 86_400_000;

export type GeocodeResult = {
  label: string;
  lat: number;
  lng: number;
};

type StreetRecord = {
  name: string;
  lat: number;
  lng: number;
};

const METROPOLITAN_STREETS = santaFeStreetsData as StreetRecord[];

function assertHostAllowed(endpointUrl: string = NOMINATIM_ENDPOINT): URL {
  const url = new URL(endpointUrl);

  if (!geocoderAllowedHosts.includes(url.hostname)) {
    throw new Error(
      `Geocoder host ${url.hostname} is not in GEOCODER_ALLOWED_HOSTS.`,
    );
  }

  return url;
}

function normalize(str: string): string {
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function formatStreetLabel(street: StreetRecord, userNumber: string | null): string {
  const streetName = street.name;
  if (streetName.includes("(San Benito)")) {
    const clean = streetName.replace(/\s*\(San Benito\)/i, "").trim();
    return userNumber ? `${clean} ${userNumber}, San Benito` : `${clean}, San Benito`;
  }
  if (streetName.includes("(Oro Verde)")) {
    const clean = streetName.replace(/\s*\(Oro Verde\)/i, "").trim();
    return userNumber ? `${clean} ${userNumber}, Oro Verde` : `${clean}, Oro Verde`;
  }
  if (streetName.includes("(San José del Rincón)")) {
    const clean = streetName.replace(/\s*\(San José del Rincón\)/i, "").trim();
    return userNumber ? `${clean} ${userNumber}, San José del Rincón` : `${clean}, San José del Rincón`;
  }
  if (streetName.includes("(Rincón)")) {
    const clean = streetName.replace(/\s*\(Rincón\)/i, "").trim();
    return userNumber ? `${clean} ${userNumber}, Rincón` : `${clean}, Rincón`;
  }
  if (streetName.includes("(Colastiné Norte)")) {
    const clean = streetName.replace(/\s*\(Colastiné Norte\)/i, "").trim();
    return userNumber ? `${clean} ${userNumber}, Colastiné Norte` : `${clean}, Colastiné Norte`;
  }
  if (streetName.includes("Zapallos") || streetName.includes("Arroyo Leyes")) {
    return userNumber ? `${streetName} ${userNumber}` : streetName;
  }
  if (streetName.includes("(Paraná)") || street.lng > -60.58) {
    const clean = streetName.replace(/\s*\(Paraná\)/i, "").trim();
    return userNumber ? `${clean} ${userNumber}, Paraná` : `${clean}, Paraná`;
  }
  return userNumber ? `${streetName} ${userNumber}, Santa Fe` : `${streetName}, Santa Fe`;
}

export function searchSantaFeStreets(query: string): GeocodeResult[] {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const numberMatch = trimmed.match(/^(.+?)\s+(\d{1,5})$/);
  const streetNameOnly = numberMatch ? numberMatch[1].trim() : trimmed;
  const userNumber = numberMatch ? numberMatch[2] : null;

  const normQuery = normalize(streetNameOnly);
  if (!normQuery) return [];

  const matches: { label: string; lat: number; lng: number; score: number }[] = [];

  for (const street of METROPOLITAN_STREETS) {
    const sNorm = normalize(street.name);
    let score = 0;

    if (sNorm === normQuery) {
      score = 100;
    } else if (sNorm.startsWith(normQuery)) {
      score = 80;
    } else if (sNorm.split(" ").some((w) => w.startsWith(normQuery))) {
      score = 60;
    } else if (sNorm.includes(normQuery)) {
      score = 40;
    }

    if (score > 0) {
      const label = formatStreetLabel(street, userNumber);
      matches.push({
        label,
        lat: street.lat,
        lng: street.lng,
        score,
      });
    }
  }

  matches.sort((a, b) => b.score - a.score);

  const results: GeocodeResult[] = [];
  const seen = new Set<string>();

  for (const m of matches) {
    if (seen.has(m.label)) continue;
    seen.add(m.label);
    results.push({ label: m.label, lat: m.lat, lng: m.lng });
    if (results.length >= MAX_RESULTS) break;
  }

  return results;
}

type NominatimReverseResponse = {
  name?: string;
  display_name?: string;
  address?: {
    road?: string;
    pedestrian?: string;
    footway?: string;
    park?: string;
    square?: string;
    amenity?: string;
    leisure?: string;
    house_number?: string;
    suburb?: string;
    neighbourhood?: string;
    city?: string;
    town?: string;
    village?: string;
  };
};

type NominatimSearchItem = {
  name?: string;
  display_name?: string;
  lat?: string;
  lon?: string;
  address?: {
    road?: string;
    pedestrian?: string;
    footway?: string;
    park?: string;
    square?: string;
    amenity?: string;
    leisure?: string;
    house_number?: string;
    suburb?: string;
    neighbourhood?: string;
    city?: string;
    town?: string;
  };
};

function cleanStreetAndDistrict(
  rawStreet: string,
  rawHouse: string,
  rawDistrict: string,
  lat: number,
  lng: number,
): { streetWithNumber: string; district: string } {
  let street = rawStreet;
  let house = rawHouse;
  let district = rawDistrict;

  if (
    lat >= -31.6475 &&
    lat <= -31.6462 &&
    lng >= -60.7049 &&
    lng <= -60.7032
  ) {
    street = "Plaza Colón";
    house = "";
    district = "Centro";
  } else if (
    lat >= -31.6429 &&
    lat <= -31.6417 &&
    lng >= -60.7031 &&
    lng <= -60.7018
  ) {
    street = "Plaza España";
    house = "";
    district = "Centro";
  }

  if (/ex[- ]?plaza\s+espa[ñn]a/i.test(street)) {
    street = street.replace(/ex[- ]?plaza\s+espa[ñn]a/gi, "Plaza España").trim();
  }
  if (/plaza\s+["“]?col[oó]n["”]?/i.test(street)) {
    street = "Plaza Colón";
  }
  if (/plaza\s+["“]?espa[ñn]a["”]?/i.test(street)) {
    street = "Plaza España";
  }

  if (lat >= -31.666 && lat <= -31.625 && lng >= -60.72 && lng <= -60.704) {
    const NS_STREETS = [
      { name: "San Jerónimo", minLng: -60.7102, maxLng: -60.709 },
      { name: "San Martín", minLng: -60.7089, maxLng: -60.7077 },
      { name: "25 de Mayo", minLng: -60.7076, maxLng: -60.7064 },
      { name: "1 de Mayo", minLng: -60.7115, maxLng: -60.7103 },
      { name: "4 de Enero", minLng: -60.7128, maxLng: -60.7116 },
      { name: "9 de Julio", minLng: -60.7141, maxLng: -60.7129 },
      { name: "Urquiza", minLng: -60.7154, maxLng: -60.7142 },
      { name: "Francia", minLng: -60.7167, maxLng: -60.7155 },
    ];
    for (const s of NS_STREETS) {
      if (lng >= s.minLng && lng <= s.maxLng) {
        const norm = street.toLowerCase();
        if (
          norm.includes("san martín") ||
          norm.includes("san martin") ||
          norm.includes("jerónimo") ||
          norm.includes("jeronimo") ||
          norm.includes("museo") ||
          norm.includes("instituto") ||
          norm.includes("carlos sylvestre")
        ) {
          if (street !== s.name) {
            street = s.name;
            house = "";
          }
          break;
        }
      }
    }
  }

  if (/ex[- ]?plaza\s+espa[ñn]a/i.test(district)) {
    district = "Centro";
  }
  if (lat <= -31.65 && lng < -60.7 && /candioti/i.test(district)) {
    district = "Barrio Sur";
  }
  if (/plaza\s+(col[oó]n|espa[ñn]a)/i.test(street)) {
    district = "Centro";
  }

  const streetWithNumber = [street, house].filter(Boolean).join(" ");
  return { streetWithNumber, district };
}

function formatNominatimResult(item: NominatimSearchItem): GeocodeResult | null {
  const lat = item.lat ? Number.parseFloat(item.lat) : Number.NaN;
  const lng = item.lon ? Number.parseFloat(item.lon) : Number.NaN;

  if (Number.isNaN(lat) || Number.isNaN(lng)) {
    return null;
  }

  const addr = item.address;
  if (!addr) {
    const cleanDisplay = (item.display_name?.slice(0, 160) || "Ubicación en Santa Fe").replace(
      /ex[- ]?plaza\s+espa[ñn]a/gi,
      "Centro",
    );
    return {
      label: cleanDisplay,
      lat,
      lng,
    };
  }

  const rawStreet =
    addr.road ||
    addr.pedestrian ||
    addr.footway ||
    addr.park ||
    addr.square ||
    addr.amenity ||
    addr.leisure ||
    item.name ||
    "";
  const rawHouse = addr.house_number || "";
  const rawDistrict = addr.suburb || addr.neighbourhood || "";
  const city = addr.city || addr.town || "Santa Fe";

  const { streetWithNumber, district } = cleanStreetAndDistrict(
    rawStreet,
    rawHouse,
    rawDistrict,
    lat,
    lng,
  );

  const parts = [streetWithNumber, district, city].filter(
    (part): part is string => Boolean(part && part.trim()),
  );

  const label =
    parts.length > 0
      ? [...new Set(parts)].join(", ").slice(0, 160)
      : (item.display_name?.slice(0, 160) || "Ubicación en Santa Fe").replace(
          /ex[- ]?plaza\s+espa[ñn]a/gi,
          "Centro",
        );

  return { label, lat, lng };
}

async function searchAddressesNominatim(query: string): Promise<GeocodeResult[]> {
  try {
    const url = assertHostAllowed(`${NOMINATIM_ENDPOINT}/search`);
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("addressdetails", "1");
    url.searchParams.set("limit", String(MAX_RESULTS));
    url.searchParams.set("countrycodes", "ar");
    url.searchParams.set("viewbox", "-60.88,-31.40,-60.40,-32.10");
    url.searchParams.set("bounded", "1");
    url.searchParams.set("q", `${query}, Santa Fe`);

    const response = await fetch(url, {
      headers: {
        accept: "application/json",
        "accept-language": "es",
        "user-agent": "ZafeApp-SantaFe/1.0 (contact@zafe.app)",
      },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });

    if (!response.ok) {
      return [];
    }

    const payload = (await response.json()) as NominatimSearchItem[];
    if (!Array.isArray(payload)) {
      return [];
    }

    const items: GeocodeResult[] = [];
    const seen = new Set<string>();

    for (const raw of payload) {
      const formatted = formatNominatimResult(raw);
      if (!formatted) continue;
      if (seen.has(formatted.label)) continue;
      seen.add(formatted.label);
      items.push(formatted);
      if (items.length >= MAX_RESULTS) break;
    }

    return items;
  } catch (error) {
    if (error instanceof Error && error.message.includes("GEOCODER_ALLOWED_HOSTS")) {
      throw error;
    }
    return [];
  }
}

async function reverseGeocodeNominatim(
  lat: number,
  lng: number,
): Promise<string | null> {
  try {
    const url = assertHostAllowed(`${NOMINATIM_ENDPOINT}/reverse`);
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("lat", String(lat));
    url.searchParams.set("lon", String(lng));

    const response = await fetch(url, {
      headers: {
        accept: "application/json",
        "accept-language": "es",
        "user-agent": "ZafeApp-SantaFe/1.0 (contact@zafe.app)",
      },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });

    if (!response.ok) {
      return null;
    }

    const payload = (await response.json()) as NominatimReverseResponse;
    const addr = payload.address;
    if (!addr) {
      return payload.display_name?.slice(0, 160) || null;
    }

    const rawStreet =
      addr.road ||
      addr.pedestrian ||
      addr.footway ||
      addr.park ||
      addr.square ||
      addr.amenity ||
      addr.leisure ||
      payload.name ||
      "";
    const rawHouse = addr.house_number || "";
    const rawDistrict = addr.suburb || addr.neighbourhood || "";
    const city = addr.city || addr.town || addr.village || (lng > -60.58 ? "Paraná" : "Santa Fe");

    const { streetWithNumber, district } = cleanStreetAndDistrict(
      rawStreet,
      rawHouse,
      rawDistrict,
      lat,
      lng,
    );

    const parts = [streetWithNumber, district, city].filter(
      (part): part is string => Boolean(part && part.trim()),
    );

    return [...new Set(parts)].join(", ").slice(0, 160) || null;
  } catch {
    return null;
  }
}

export async function searchAddresses(
  query: string,
): Promise<GeocodeResult[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  assertHostAllowed();

  const cacheKey = normalize(trimmed);
  const cached = geocodingCache.get(cacheKey);

  if (cached) {
    return cached;
  }

  const localResults = searchSantaFeStreets(trimmed);
  if (localResults.length > 0) {
    geocodingCache.set(cacheKey, localResults, CACHE_TTL_MS);
    return localResults;
  }

  const upstreamResults = await searchAddressesNominatim(trimmed);
  if (upstreamResults.length > 0) {
    geocodingCache.set(cacheKey, upstreamResults, CACHE_TTL_MS);
    return upstreamResults;
  }

  return [];
}

export async function reverseGeocode(
  lat: number,
  lng: number,
): Promise<string> {
  const cacheKey = `${lat.toFixed(4)},${lng.toFixed(4)}`;
  const cached = reverseGeocodingCache.get(cacheKey);

  if (cached) {
    return cached;
  }

  const fromNominatim = await reverseGeocodeNominatim(lat, lng);
  if (fromNominatim) {
    reverseGeocodingCache.set(cacheKey, fromNominatim, CACHE_TTL_MS);
    return fromNominatim;
  }

  const fallback = lng > -60.58 ? "Ubicación en Paraná" : "Ubicación en Santa Fe";
  reverseGeocodingCache.set(cacheKey, fallback, CACHE_TTL_MS);
  return fallback;
}

export const geocoderConfig = {
  endpoint: NOMINATIM_ENDPOINT,
  timeoutMs: TIMEOUT_MS,
  maxResults: MAX_RESULTS,
} as const;
