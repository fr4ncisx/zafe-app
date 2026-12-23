import { Inject, Injectable, ServiceUnavailableException } from "@nestjs/common";
import { z } from "zod";

import { API_ENV } from "../../core/core.module";
import type { ApiEnv } from "../../core/env";

const boxSchema = z.object({
  x: z.number().int().min(0),
  y: z.number().int().min(0),
  width: z.number().int().min(1),
  height: z.number().int().min(1),
});

const mediaGuardSchema = z.object({
  moderation: z.object({
    ok: z.boolean(),
    reason: z.enum(["nsfw", "unavailable"]).nullable().optional(),
    ambiguous: z.boolean().optional(),
  }),
  lines: z.array(z.object({ text: z.string(), box: boxSchema })),
  boxes: z.array(boxSchema),
  width: z.number().int().min(1),
  height: z.number().int().min(1),
  elapsed_ms: z.number().int().min(0),
});

export type MediaGuardResponse = z.infer<typeof mediaGuardSchema>;

const CIRCUIT_FAILURE_THRESHOLD = 3;
const CIRCUIT_OPEN_MS = 30_000;
const TRANSIENT_STATUSES = new Set([502, 503, 504]);

@Injectable()
export class MediaGuardService {
  private consecutiveFailures = 0;
  private circuitOpenUntil = 0;

  constructor(@Inject(API_ENV) private readonly env: ApiEnv) {}

  resetCircuitForTests(): void {
    this.consecutiveFailures = 0;
    this.circuitOpenUntil = 0;
  }

  async analyzeImage(bytes: Uint8Array, mimeType: string): Promise<MediaGuardResponse> {
    const baseUrl = this.env.MEDIA_GUARD_URL.trim().replace(/\/+$/, "");
    if (!baseUrl) {
      throw new ServiceUnavailableException({
        title: "Servicio de revisión no configurado",
        detail: "Configurá MEDIA_GUARD_URL para analizar fotos.",
      });
    }

    if (Date.now() < this.circuitOpenUntil) {
      throw new ServiceUnavailableException({
        title: "El servicio de revisión de fotos no está disponible temporalmente",
        detail: "Probá de nuevo en unos segundos o publicá el aviso sin foto.",
      });
    }

    const headers: Record<string, string> = {};
    if (this.env.MEDIA_GUARD_TOKEN) {
      headers["X-Media-Guard-Token"] = this.env.MEDIA_GUARD_TOKEN;
    }

    let lastResponse: Response | null = null;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const form = new FormData();
      const copy = new Uint8Array(bytes.byteLength);
      copy.set(bytes);
      form.append("file", new Blob([copy], { type: mimeType || "image/png" }), "photo.png");

      try {
        const response = await fetch(`${baseUrl}/v1/analyze`, {
          method: "POST",
          headers,
          body: form,
          signal: AbortSignal.timeout(25_000),
        });
        if (response.ok) {
          lastResponse = response;
          break;
        }
        if (TRANSIENT_STATUSES.has(response.status) && attempt === 0) {
          await new Promise((resolve) => setTimeout(resolve, 300));
          continue;
        }
        this.recordFailure();
        throw new ServiceUnavailableException({
          title: "No pudimos revisar esta foto",
          detail: "Probá de nuevo en unos segundos.",
        });
      } catch (error) {
        if (error instanceof ServiceUnavailableException) {
          throw error;
        }
        if (attempt === 0) {
          await new Promise((resolve) => setTimeout(resolve, 300));
          continue;
        }
        this.recordFailure();
        throw new ServiceUnavailableException({
          title: "No pudimos conectar con el servicio de revisión de fotos",
          detail: "Probá de nuevo en unos segundos o publicá el aviso sin foto.",
        });
      }
    }

    if (!lastResponse) {
      this.recordFailure();
      throw new ServiceUnavailableException({
        title: "No pudimos revisar esta foto",
        detail: "Probá de nuevo en unos segundos.",
      });
    }

    let json: unknown;
    try {
      json = await lastResponse.json();
    } catch {
      this.recordFailure();
      throw new ServiceUnavailableException({
        title: "Respuesta inválida del servicio de moderación",
      });
    }

    const parsed = mediaGuardSchema.safeParse(json);
    if (!parsed.success) {
      this.recordFailure();
      throw new ServiceUnavailableException({
        title: "Respuesta inválida del servicio de moderación",
      });
    }

    this.consecutiveFailures = 0;
    this.circuitOpenUntil = 0;
    return parsed.data;
  }

  private recordFailure(): void {
    this.consecutiveFailures += 1;
    if (this.consecutiveFailures >= CIRCUIT_FAILURE_THRESHOLD) {
      this.circuitOpenUntil = Date.now() + CIRCUIT_OPEN_MS;
    }
  }
}
