import "reflect-metadata";
import { describe, expect, it } from "bun:test";
import { BadRequestException } from "@nestjs/common";
import sharp from "sharp";

import { apiEnvSchema } from "../src/core/env";
import type { AuthenticatedRequest } from "../src/modules/auth/auth.types";
import { UploadsController } from "../src/modules/uploads/uploads.controller";

const TEST_KEY = Buffer.alloc(32, 7).toString("base64");
const TEST_ENV = apiEnvSchema.parse({
  NODE_ENV: "test",
  APP_ENV: "test",
  DATABASE_URL: "postgresql://postgres:postgres@127.0.0.1:54322/postgres",
  REDIS_URL: "",
  CONTACT_ENCRYPTION_KEY: TEST_KEY,
  TOKEN_SECRET: TEST_KEY,
  OBJECT_STORAGE_ENDPOINT: "http://127.0.0.1:9000",
  OBJECT_STORAGE_ACCESS_KEY_ID: "local",
  OBJECT_STORAGE_SECRET_ACCESS_KEY: "local",
  OBJECT_STORAGE_BUCKET: "zafe-local",
  OBJECT_STORAGE_PUBLIC_BASE_URL: "http://127.0.0.1:9000/zafe-local",
  MEDIA_GUARD_URL: "http://127.0.0.1:8000",
  NEXT_PUBLIC_SITE_URL: "http://127.0.0.1:3100",
});

async function makeValidPng(): Promise<Buffer> {
  return sharp({
    create: { width: 200, height: 150, channels: 3, background: { r: 20, g: 120, b: 60 } },
  })
    .png()
    .toBuffer();
}

function makeUploadReq(buffer: Buffer, userId = "user-1"): AuthenticatedRequest {
  return {
    user: { id: userId, email: "u@zafe.test", name: "User", role: "USER" },
    file: async () => ({ toBuffer: async () => buffer }),
  } as unknown as AuthenticatedRequest;
}

describe("UploadsController NSFW, document/card redaction, and receipt verification", () => {
  it("rejects NSFW images with 400 BadRequestException", async () => {
    const controller = new UploadsController(
      {
        analyzeImage: async () => ({
          moderation: { ok: false, reason: "nsfw", ambiguous: false },
          lines: [],
          boxes: [],
          width: 200,
          height: 150,
          elapsed_ms: 12,
        }),
      } as never,
      {} as never,
      {} as never,
      TEST_ENV,
    );

    const png = await makeValidPng();
    await expect(controller.analyze(makeUploadReq(png))).rejects.toBeInstanceOf(BadRequestException);
  });

  it("applies automatic redaction boxes for DNI/cards/QR and issues a verifiable receipt", async () => {
    const storedRecords: unknown[] = [];
    const controller = new UploadsController(
      {
        analyzeImage: async () => ({
          moderation: { ok: true, reason: null, ambiguous: false },
          lines: [{ text: "DNI 35.123.456", box: { x: 20, y: 20, width: 100, height: 30 } }],
          boxes: [{ x: 20, y: 20, width: 100, height: 30 }],
          width: 200,
          height: 150,
          elapsed_ms: 25,
        }),
      } as never,
      {
        sanitizeAndStoreWebp: async (rawBytes: Uint8Array) => ({
          key: "listings/2026-12-22/test.webp",
          url: "http://127.0.0.1:9000/zafe-local/listings/2026-12-22/test.webp",
          bytes: rawBytes.byteLength,
          webp: Buffer.from(rawBytes),
        }),
      } as never,
      {
        listingPhoto: {
          create: async (args: unknown) => {
            storedRecords.push(args);
            return { id: "photo-1" };
          },
        },
      } as never,
      TEST_ENV,
    );

    const png = await makeValidPng();
    const analyzed = await controller.analyze(makeUploadReq(png));
    expect(analyzed.decision).toBe("approve");
    expect(analyzed.redactionCount).toBe(1);
    expect(analyzed.automaticBoxes.length).toBe(1);
    expect(analyzed.receipt.length).toBeGreaterThan(20);

    const finalized = await controller.finalize(
      { image: analyzed.image, receipt: analyzed.receipt, boxes: [] },
      makeUploadReq(png),
    );
    expect(finalized.key).toBe("listings/2026-12-22/test.webp");
    expect(finalized.contentType).toBe("image/webp");
    expect(storedRecords.length).toBe(1);

    await expect(
      controller.finalize(
        {
          image: Buffer.from("tampered-bytes").toString("base64"),
          receipt: analyzed.receipt,
          boxes: [],
        },
        makeUploadReq(png),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
