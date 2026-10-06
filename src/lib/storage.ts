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
 * Where the photos live.
 *
 * There is no fallback host and no region to build one from. The address is
 * configured, because every server this project talks to is an S3 compatible one
 * whose address is known: s3rver on a laptop, MinIO on a machine we choose. A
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

      s3rver and MinIO both need it; a bucket in their host name is a bucket they
      cannot resolve. Backblaze wanted the other one, which is the only reason this
      used to be conditional. The provider is gone from the code, so the flag is
      not a setting: a knob with one reachable position is a variable that will be
      set wrongly. Putting it back is one line if a host ever needs the other style.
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
    new DeleteObjectCommand({ Bucket: env.OBJECT_STORAGE_BUCKET, Key: key }),
  );
}

export const storageConfig = {
  presignTtlSeconds: PRESIGN_TTL_SECONDS,
  endpoint: storageEndpoint,
  // Same reasoning as the client: path style is what every host here speaks.
  pathStyle: true,
} as const;
