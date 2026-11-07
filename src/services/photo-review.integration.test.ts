import { ListObjectsV2Command } from "@aws-sdk/client-s3";
import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";
import { env } from "@/lib/env";
import { deletePhoto, publicPhotoUrl, readPublicPhoto, storageClient } from "@/lib/storage";
import { analyzePhoto, finalizePhoto, verifyPublicationPhoto } from "./photo-review";

vi.mock("@/lib/image-moderator", () => ({ moderateImageBuffer: async () => ({ ok: true }) }));

describe("reviewed photo storage", () => {
  it("keeps originals out of RustFS and stores only a verifiable redacted image", async () => {
    const list = () => storageClient.send(new ListObjectsV2Command({ Bucket: env.OBJECT_STORAGE_BUCKET }));
    const before = await list();
    const original = await sharp({ create: { width: 240, height: 160, channels: 3, background: "#000000" } }).png().toBuffer();
    const analyzed = await analyzePhoto(original, "fictional-test-user");
    expect((await list()).KeyCount).toBe(before.KeyCount);
    const final = await finalizePhoto(Buffer.from(analyzed.image, "base64"), analyzed.receipt, [{ x: 10, y: 10, width: 100, height: 60 }], "fictional-test-user");
    try {
      const publicRead = await fetch(publicPhotoUrl(final.key));
      expect(publicRead.ok).toBe(true);
      const stored = await readPublicPhoto(publicPhotoUrl(final.key));
      expect(stored?.contentType).toBe("image/webp");
      const { data, info } = await sharp(stored!.bytes).raw().toBuffer({ resolveWithObject: true });
      const offset = (30 * info.width + 30) * info.channels;
      expect([...data.subarray(offset, offset + 3)]).toEqual([255, 255, 255]);
      expect((await verifyPublicationPhoto(final, "fictional-test-user")).ok).toBe(true);
      expect((await verifyPublicationPhoto(final, "different-user")).ok).toBe(false);
    } finally { await deletePhoto(final.key); }
    expect(await readPublicPhoto(publicPhotoUrl(final.key))).toBeNull();
  }, 35_000);
});
