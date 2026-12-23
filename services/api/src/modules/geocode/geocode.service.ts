import { Inject, Injectable, ServiceUnavailableException } from "@nestjs/common";
import { z } from "zod";

import { API_ENV } from "../../core/core.module";
import type { ApiEnv } from "../../core/env";
import { RedisService } from "../../core/redis.service";

export const geocodeQuerySchema = z.object({
  q: z.string().trim().min(3, "Escribí al menos 3 caracteres").max(120),
});

export type GeocodeQuery = z.infer<typeof geocodeQuerySchema>;

type GeocodeItem = {
  label: string;
  lat: number;
  lng: number;
};

const nominatimItemSchema = z.object({
  display_name: z.string(),
  lat: z.coerce.number(),
  lon: z.coerce.number(),
});

@Injectable()
export class GeocodeService {
  private readonly allowedHosts: Set<string>;

  constructor(
    @Inject(API_ENV) env: ApiEnv,
    private readonly redis: RedisService,
  ) {
    this.allowedHosts = new Set(
      env.GEOCODER_ALLOWED_HOSTS.split(",")
        .map((host) => host.trim().toLowerCase())
        .filter(Boolean),
    );
  }

  async search(query: string): Promise<{ results: GeocodeItem[] }> {
    const cacheKey = `geocode:v1:${query.toLowerCase()}`;
    const cached = await this.redis.safeGet(cacheKey);
    if (cached) {
      try {
        return { results: JSON.parse(cached) as GeocodeItem[] };
      } catch {
        void 0;
      }
    }

    const endpoint = new URL("https://nominatim.openstreetmap.org/search");
    if (!this.allowedHosts.has(endpoint.hostname.toLowerCase())) {
      throw new ServiceUnavailableException({ title: "Geocodificador no habilitado." });
    }
    endpoint.searchParams.set("q", `${query}, Santa Fe, Argentina`);
    endpoint.searchParams.set("format", "jsonv2");
    endpoint.searchParams.set("limit", "5");

    let response: Response;
    try {
      response = await fetch(endpoint, {
        headers: { "user-agent": "ZafeAPI/0.1" },
        signal: AbortSignal.timeout(8_000),
      });
    } catch {
      throw new ServiceUnavailableException({
        title: "No pudimos buscar esa dirección en este momento.",
        detail: "Probá de nuevo en unos segundos o marcá el punto en el mapa.",
      });
    }
    if (!response.ok) {
      throw new ServiceUnavailableException({ title: "No pudimos buscar esa dirección." });
    }

    let rawJson: unknown;
    try {
      rawJson = await response.json();
    } catch {
      return { results: [] };
    }

    const parsed = z.array(nominatimItemSchema).safeParse(rawJson);
    if (!parsed.success) {
      return { results: [] };
    }

    const results: GeocodeItem[] = parsed.data.map((item) => ({
      label: item.display_name,
      lat: item.lat,
      lng: item.lon,
    }));
    await this.redis.safeSet(cacheKey, JSON.stringify(results), 3600);
    return { results };
  }
}
