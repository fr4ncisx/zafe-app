import "server-only";

import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
} from "@aws-sdk/client-s3";

import { env } from "@/lib/env";
import {
  sanitizeImageBytes,
  type PhotoRejection,
} from "@/lib/image-sanitizer";
import type { AllowedImageType } from "@/lib/image";
import { storageClient } from "@/lib/storage";

export type PhotoSanitizeResult =
  | {
      ok: true;
      bytes: number;
      width: number;
      height: number;
      contentType: AllowedImageType;
    }
  | { ok: false; reason: PhotoRejection };

async function download(key: string): Promise<Uint8Array | null> {
  try {
    const response = await storageClient.send(
      new GetObjectCommand({ Bucket: env.OBJECT_STORAGE_BUCKET, Key: key }),
    );

    return (await response.Body?.transformToByteArray()) ?? null;
  } catch {
    return null;
  }
}

async function upload(key: string, body: Uint8Array, contentType: string) {
  await storageClient.send(
    new PutObjectCommand({
      Bucket: env.OBJECT_STORAGE_BUCKET,
      Key: key,
      Body: body,
      ContentType: contentType,
      CacheControl: "public, max-age=31536000, immutable",
    }),
  );
}

async function remove(key: string) {
  try {
    await storageClient.send(
      new DeleteObjectCommand({ Bucket: env.OBJECT_STORAGE_BUCKET, Key: key }),
    );
  } catch {
    // The object is already gone or unreachable. Nothing else to do.
  }
}

/**
 * Storage wrapper around `sanitizeImageBytes`: verify, re-encode in place, and
 * delete anything rejected.
 *
 * A rejected photo is removed from the bucket immediately, so it cannot be
 * retried with the same key or served through the CDN.
 */
export async function sanitizeUploadedPhoto(input: {
  key: string;
  contentType: AllowedImageType;
}): Promise<PhotoSanitizeResult> {
  const original = await download(input.key);

  if (!original) {
    return { ok: false, reason: "missing" };
  }

  const sanitized = await sanitizeImageBytes({
    bytes: original,
    contentType: input.contentType,
  });

  if (!sanitized.ok) {
    await remove(input.key);

    return sanitized;
  }

  try {
    await upload(input.key, sanitized.bytes, sanitized.contentType);
  } catch {
    await remove(input.key);

    return { ok: false, reason: "unreadable" };
  }

  return {
    ok: true,
    bytes: sanitized.bytes.byteLength,
    width: sanitized.width,
    height: sanitized.height,
    contentType: sanitized.contentType,
  };
}
