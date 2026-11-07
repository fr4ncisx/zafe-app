import "server-only";

import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { randomUUID } from "node:crypto";

import { env } from "@/lib/env";
import {
  extensionForType,
  MAX_PHOTO_BYTES,
  sniffImageMime,
  type AllowedImageType,
} from "@/lib/image";
import { publicPhotoKeyFromUrl } from "@/lib/public-photo-url";

const PRESIGN_TTL_SECONDS = 120;
export const PHOTO_CACHE_CONTROL = "public, max-age=3600, immutable";

/**
 * Where the photos live.
 *
 * There is no fallback host and no region to build one from. The address is
 * configured, because every server this project talks to is an S3 compatible one
 * whose address is known: local RustFS or a configured production service. A
 * default would only ever be right for one of them, and a default that is right
 * for one is a bug waiting for the other.
 */
export const storageEndpoint = env.OBJECT_STORAGE_ENDPOINT;

export function createStorageClient(): S3Client {
  return new S3Client({
    region: env.OBJECT_STORAGE_REGION,
    endpoint: storageEndpoint,
    /*
      Path style addressing, which is `host/bucket/key` rather than
      `bucket.host/key`, and it is not negotiable here.

      Local RustFS and the configured B2 endpoint use path-style addressing. Keep
      it explicit so no request derives a bucket hostname from the region.
    */
    forcePathStyle: true,
    credentials: {
      accessKeyId: env.OBJECT_STORAGE_ACCESS_KEY_ID,
      secretAccessKey: env.OBJECT_STORAGE_SECRET_ACCESS_KEY,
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
  return `${env.OBJECT_STORAGE_PUBLIC_BASE_URL.replace(/\/$/, "")}/${key}`;
}

/** Read an app-owned photo without making the image renderer fetch a URL. */
export async function readPublicPhoto(
  photoUrl: string | null,
): Promise<{ bytes: Uint8Array; contentType: AllowedImageType } | null> {
  const key = publicPhotoKeyFromUrl(
    photoUrl,
    env.OBJECT_STORAGE_PUBLIC_BASE_URL,
  );

  if (!key) {
    return null;
  }

  try {
    const response = await storageClient.send(
      new GetObjectCommand({ Bucket: env.OBJECT_STORAGE_BUCKET, Key: key }),
    );

    if (
      !response.Body ||
      response.ContentLength === undefined ||
      response.ContentLength > MAX_PHOTO_BYTES
    ) {
      return null;
    }

    const bytes = await response.Body.transformToByteArray();
    const contentType = sniffImageMime(bytes);

    if (bytes.byteLength === 0 || bytes.byteLength > MAX_PHOTO_BYTES || !contentType) {
      return null;
    }

    return { bytes, contentType };
  } catch {
    return null;
  }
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
    Bucket: env.OBJECT_STORAGE_BUCKET,
    Key: input.key,
    ContentType: input.contentType,
  });

  const url = await getSignedUrl(storageClient, command, {
    expiresIn: PRESIGN_TTL_SECONDS,
  });

  return { url, expiresIn: PRESIGN_TTL_SECONDS };
}

export async function storePhoto(input: {
  key: string;
  body: Uint8Array;
  contentType: AllowedImageType;
}): Promise<void> {
  await storageClient.send(
    new PutObjectCommand({
      Bucket: env.OBJECT_STORAGE_BUCKET,
      Key: input.key,
      Body: input.body,
      ContentType: input.contentType,
      CacheControl: PHOTO_CACHE_CONTROL,
    }),
  );
}

/** Removes the object. Used when a photo is rejected and on listing delete. */
export async function deletePhoto(key: string): Promise<void> {
  await storageClient.send(
    new DeleteObjectCommand({ Bucket: env.OBJECT_STORAGE_BUCKET, Key: key }),
  );
}

export const storageConfig = {
  presignTtlSeconds: PRESIGN_TTL_SECONDS,
  endpoint: storageEndpoint,
  // Same reasoning as the client: path style is what every host here speaks.
  pathStyle: true,
} as const;
