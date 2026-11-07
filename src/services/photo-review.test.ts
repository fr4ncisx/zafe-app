import { beforeEach, describe, expect, it, vi } from "vitest";
import sharp from "sharp";

vi.mock("@/lib/env", () => ({ env: { TOKEN_SECRET: Buffer.alloc(32, 43).toString("base64") } }));
vi.mock("@/lib/image-moderator", () => ({ moderateImageBuffer: vi.fn().mockResolvedValue({ ok: true }) }));
vi.mock("@/lib/storage", () => ({ buildPhotoKey: () => "2026/11/final.webp", publicPhotoUrl: (key: string) => `https://example.test/${key}`, readPublicPhoto: vi.fn(), storePhoto: vi.fn() }));
vi.mock("@/lib/photo-recognition", () => ({ recognizePhoto: vi.fn().mockResolvedValue({ lines: [], boxes: [] }) }));

import { analyzePhoto, finalizePhoto, paintRedactions, verifyPublicationPhoto } from "./photo-review";
import { recognizePhoto } from "@/lib/photo-recognition";
import { photoHash, signPhotoReceipt } from "@/lib/photo-receipt";
import { readPublicPhoto, storePhoto } from "@/lib/storage";

beforeEach(() => vi.clearAllMocks());
const image = () => sharp({ create: { width: 80, height: 60, channels: 3, background: "#000000" } }).png().toBuffer();

describe("reviewed photo processing", () => {
  it("does not store originals or analyzed previews", async () => {
    const result = await analyzePhoto(await image(), "owner");
    expect(result.redactionCount).toBe(0);
    expect(result.receipt).toBeTruthy();
    expect(storePhoto).not.toHaveBeenCalled();
  });

  it("rejects simultaneous analysis and releases capacity after a failure", async () => {
    const bytes = await image();
    let fail: (error: Error) => void = () => {};
    vi.mocked(recognizePhoto).mockImplementationOnce(() => new Promise((_, reject) => { fail = reject; }));
    const first = analyzePhoto(bytes, "owner");
    const firstError = expect(first).rejects.toThrow("unavailable");
    await vi.waitFor(() => expect(recognizePhoto).toHaveBeenCalled());
    await expect(analyzePhoto(bytes, "owner")).rejects.toThrow("otra foto");
    fail(new Error("unavailable"));
    await firstError;
    await expect(analyzePhoto(bytes, "owner")).resolves.toHaveProperty("receipt");
  });
  it("replaces sensitive pixels with opaque white and removes metadata", async () => {
    const original = await image();
    const final = await paintRedactions(original, [{ x: 10, y: 10, width: 30, height: 20 }], 80, 60);
    const { data, info } = await sharp(final).raw().toBuffer({ resolveWithObject: true });
    const offset = (20 * info.width + 20) * info.channels;
    expect([...data.subarray(offset, offset + 3)]).toEqual([255, 255, 255]);
    expect((await sharp(final).metadata()).exif).toBeUndefined();
  });

  it("rejects masks outside the image", async () => {
    await expect(paintRedactions(await image(), [{ x: 79, y: 0, width: 3, height: 2 }], 80, 60)).rejects.toThrow("fuera");
  });

  it("stores only finalized bytes and verifies publication ownership and content", async () => {
    const original = await image();
    const token = signPhotoReceipt({ stage: "analysis", userId: "owner", hash: photoHash(original), width: 80, height: 60 });
    const result = await finalizePhoto(original, token, [{ x: 0, y: 0, width: 30, height: 30 }], "owner");
    const stored = vi.mocked(storePhoto).mock.calls[0][0];
    expect(Buffer.compare(Buffer.from(stored.body), original)).not.toBe(0);
    vi.mocked(readPublicPhoto).mockResolvedValue({ bytes: new Uint8Array(stored.body), contentType: "image/webp" });
    expect((await verifyPublicationPhoto(result, "owner")).ok).toBe(true);
    expect((await verifyPublicationPhoto(result, "other")).ok).toBe(false);
    vi.mocked(readPublicPhoto).mockResolvedValue({ bytes: original, contentType: "image/png" });
    expect((await verifyPublicationPhoto(result, "owner")).ok).toBe(false);
  });

  it("rejects replacement bytes before storing anything", async () => {
    const token = signPhotoReceipt({ stage: "analysis", userId: "owner", hash: "wrong", width: 80, height: 60 });
    await expect(finalizePhoto(await image(), token, [], "owner")).rejects.toThrow("foto cambió");
    expect(storePhoto).not.toHaveBeenCalled();
    expect((await verifyPublicationPhoto({ key: "arbitrary", contentType: "image/webp" }, "owner")).ok).toBe(false);
  });
});
