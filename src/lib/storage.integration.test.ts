import { afterAll, describe, expect, it } from "vitest";

import { env } from "@/lib/env";
import {
  buildPhotoKey,
  deletePhoto,
  presignPhotoUpload,
  publicPhotoUrl,
  readPublicPhoto,
  storePhoto,
} from "@/lib/storage";

const photoKey = buildPhotoKey("image/png");
const imageBytes = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p5sAAAAASUVORK5CYII=",
  "base64",
);

describe("S3-compatible local storage", () => {
  afterAll(async () => {
    await deletePhoto(photoKey).catch(() => undefined);
  });

  it("allows browser photo upload preflight from the configured site origin", async () => {
    const configuredOrigin = new URL(
      process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
    ).origin;
    const response = await fetch(
      `${env.OBJECT_STORAGE_ENDPOINT}/${env.OBJECT_STORAGE_BUCKET}/cors-probe`,
      {
        method: "OPTIONS",
        headers: {
          Origin: configuredOrigin,
          "Access-Control-Request-Method": "PUT",
          "Access-Control-Request-Headers": "content-type",
        },
      },
    );

    expect(response.ok).toBe(true);
    expect(response.headers.get("access-control-allow-origin")).toBe(
      configuredOrigin,
    );
    expect(response.headers.get("access-control-allow-methods")).toContain(
      "PUT",
    );
  });

  it("supports signed upload, server-side storage, reads, and deletion", async () => {
    const photoUrl = publicPhotoUrl(photoKey);
    const signedUpload = await presignPhotoUpload({
      key: photoKey,
      contentType: "image/png",
    });
    const upload = await fetch(signedUpload.url, {
      method: "PUT",
      headers: { "content-type": "image/png" },
      body: imageBytes,
    });

    expect(upload.status).toBe(200);
    await storePhoto({
      key: photoKey,
      body: imageBytes,
      contentType: "image/png",
    });

    const publicRead = await fetch(photoUrl);
    expect(publicRead.status).toBe(200);
    expect(publicRead.headers.get("cache-control")).toBe(
      "public, max-age=3600, immutable",
    );
    expect(publicRead.headers.get("content-type")).toContain("image/png");
    const publicBytes = Buffer.from(await publicRead.arrayBuffer());
    expect(publicBytes).toEqual(imageBytes);

    const applicationRead = await readPublicPhoto(photoUrl);
    expect(applicationRead?.contentType).toBe("image/png");
    expect(Buffer.from(applicationRead?.bytes ?? [])).toEqual(publicBytes);

    await deletePhoto(photoKey);
    expect(await readPublicPhoto(photoUrl)).toBeNull();
  });
});
