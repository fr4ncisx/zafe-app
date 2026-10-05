import "server-only";

import {
  DeleteObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { randomUUID } from "node:crypto";

import { env } from "@/lib/env";
import { extensionForType, type AllowedImageType } from "@/lib/image";

const PRESIGN_TTL_SECONDS = 120;

/**
 * Backblaze derives its host from the region. `B2_ENDPOINT` overrides that,
 * which is what lets the integration suite run against a local S3 server.
 */
export const storageEndpoint =
  env.B2_ENDPOINT || `https://s3.${env.B2_REGION}.backblazeb2.com`;

export function createStorageClient(): S3Client {
  return new S3Client({
    region: env.B2_REGION,
    endpoint: storageEndpoint,
    // Local S3 servers need path style addressing; Backblaze does not.
    forcePathStyle: env.B2_ENDPOINT !== "",
    credentials: {
      accessKeyId: env.B2_ACCESS_KEY_ID,
      secretAccessKey: env.B2_SECRET_ACCESS_KEY,
    },
  });
}

export const storageClient = createStorageClient();

/**
 * Random key under a date prefix. Unpredictable names keep listing photos
 * from being enumerable, and the date prefix keeps buckets browsable.
 */
export function buildPhotoKey(contentType: AllowedImageType): string {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");

  return `${year}/${month}/${randomUUID()}.${extensionForType(contentType)}`;
}

/** Public CDN URL for a stored object. */
export function publicPhotoUrl(key: string): string {
  return `${env.B2_PUBLIC_BASE_URL.replace(/\/$/, "")}/${key}`;
}

/**
 * Presigned PUT. The Content-Type is part of the signature, so the client
 * cannot upload a different type than the one the server approved. The size
 * cannot be part of a PUT signature, which is why the object is verified and
 * re-encoded before the listing is created.
 */
export async function presignPhotoUpload(input: {
  key: string;
  contentType: AllowedImageType;
}): Promise<{ url: string; expiresIn: number }> {
  const command = new PutObjectCommand({
    Bucket: env.B2_BUCKET,
    Key: input.key,
    ContentType: input.contentType,
    CacheControl: "public, max-age=31536000, immutable",
  });

  const url = await getSignedUrl(storageClient, command, {
    expiresIn: PRESIGN_TTL_SECONDS,
  });

  return { url, expiresIn: PRESIGN_TTL_SECONDS };
}

/** Removes the object. Used when a photo is rejected and on listing delete. */
export async function deletePhoto(key: string): Promise<void> {
  await storageClient.send(
    new DeleteObjectCommand({ Bucket: env.B2_BUCKET, Key: key }),
  );
}

export const storageConfig = {
  presignTtlSeconds: PRESIGN_TTL_SECONDS,
  endpoint: storageEndpoint,
  pathStyle: env.B2_ENDPOINT !== "",
} as const;
