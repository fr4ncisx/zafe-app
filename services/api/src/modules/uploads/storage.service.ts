import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { BadRequestException, Inject, Injectable, ServiceUnavailableException } from "@nestjs/common";
import { randomBytes } from "node:crypto";
import sharp from "sharp";

import { API_ENV } from "../../core/core.module";
import type { ApiEnv } from "../../core/env";

@Injectable()
export class StorageService {
  private readonly s3: S3Client;

  constructor(@Inject(API_ENV) private readonly env: ApiEnv) {
    this.s3 = new S3Client({
      region: env.OBJECT_STORAGE_REGION,
      endpoint: env.OBJECT_STORAGE_ENDPOINT,
      forcePathStyle: true,
      credentials: {
        accessKeyId: env.OBJECT_STORAGE_ACCESS_KEY_ID,
        secretAccessKey: env.OBJECT_STORAGE_SECRET_ACCESS_KEY,
      },
    });
  }

  async createPresignedUpload(contentType: string): Promise<{ key: string; uploadUrl: string; publicUrl: string }> {
    const ext = contentType === "image/png" ? "png" : contentType === "image/jpeg" ? "jpg" : "webp";
    const datePrefix = new Date().toISOString().slice(0, 10);
    const key = `listings/${datePrefix}/${randomBytes(16).toString("hex")}.${ext}`;
    const command = new PutObjectCommand({
      Bucket: this.env.OBJECT_STORAGE_BUCKET,
      Key: key,
      ContentType: contentType,
    });
    let uploadUrl: string;
    try {
      uploadUrl = await getSignedUrl(this.s3, command, { expiresIn: 300 });
    } catch {
      throw new ServiceUnavailableException({
        title: "No pudimos preparar la subida de la foto en este momento.",
        detail: "Probá de nuevo en unos segundos.",
      });
    }
    const base = this.env.OBJECT_STORAGE_PUBLIC_BASE_URL.replace(/\/+$/, "");
    return { key, uploadUrl, publicUrl: `${base}/${key}` };
  }

  async sanitizeAndStoreWebp(
    rawBytes: Uint8Array,
    boxes: { x: number; y: number; width: number; height: number }[] = [],
  ): Promise<{ key: string; url: string; bytes: number; webp: Buffer }> {
    const overlays = boxes.map((box) => ({
      input: {
        create: {
          width: box.width,
          height: box.height,
          channels: 3 as const,
          background: "#ffffff",
        },
      },
      left: box.x,
      top: box.y,
    }));

    let buffer: Buffer;
    try {
      const pipeline = sharp(rawBytes, { limitInputPixels: 40_000_000 })
        .rotate()
        .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true });
      buffer = await (overlays.length > 0 ? pipeline.composite(overlays) : pipeline)
        .webp({ quality: 88 })
        .toBuffer();
    } catch {
      throw new BadRequestException({
        title: "Elegí una foto válida (JPG, PNG, WebP o AVIF).",
      });
    }

    const datePrefix = new Date().toISOString().slice(0, 10);
    const key = `listings/${datePrefix}/${randomBytes(16).toString("hex")}.webp`;

    try {
      await this.s3.send(
        new PutObjectCommand({
          Bucket: this.env.OBJECT_STORAGE_BUCKET,
          Key: key,
          Body: buffer,
          ContentType: "image/webp",
          CacheControl: "public, max-age=3600",
        }),
        { abortSignal: AbortSignal.timeout(15_000) },
      );
    } catch {
      throw new ServiceUnavailableException({
        title: "No pudimos guardar la foto en este momento.",
        detail: "Probá de nuevo en unos segundos o publicá el aviso sin foto.",
      });
    }

    const base = this.env.OBJECT_STORAGE_PUBLIC_BASE_URL.replace(/\/+$/, "");
    return { key, url: `${base}/${key}`, bytes: buffer.byteLength, webp: buffer };
  }
}
