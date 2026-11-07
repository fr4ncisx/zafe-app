import "server-only";
import sharp from "sharp";
import { recognizePhoto } from "@/lib/photo-recognition";
import { MAX_PHOTO_BYTES, sniffImageMime } from "@/lib/image";
import { moderateImageBuffer } from "@/lib/image-moderator";
import { photoHash, signPhotoReceipt, verifyPhotoReceipt } from "@/lib/photo-receipt";
import { buildPhotoKey, publicPhotoUrl, readPublicPhoto, storePhoto } from "@/lib/storage";
import { detectSensitiveRegions } from "./photo-redaction";
import type { RedactionBox } from "@/validations/photo-review";

let analyzing = false;

export class PhotoReviewError extends Error {
  constructor(public readonly status: number, message: string, public readonly reason?: "content") { super(message); }
}

export async function paintRedactions(bytes: Uint8Array, boxes: RedactionBox[], width: number, height: number): Promise<Buffer> {
  const overlays = boxes.map((box) => {
    if (box.x + box.width > width || box.y + box.height > height) throw new PhotoReviewError(400, "Un bloque quedó fuera de la foto.");
    return { input: { create: { width: box.width, height: box.height, channels: 3 as const, background: "#ffffff" } }, left: box.x, top: box.y };
  });
  return sharp(bytes, { limitInputPixels: 40_000_000 }).composite(overlays).webp({ quality: 90 }).toBuffer();
}

export async function analyzePhoto(bytes: Uint8Array, userId: string, signal?: AbortSignal) {
  if (analyzing) throw new PhotoReviewError(503, "Estamos revisando otra foto. Probá de nuevo en unos segundos.");
  if (!bytes.length || bytes.length > MAX_PHOTO_BYTES || !sniffImageMime(bytes)) throw new PhotoReviewError(400, "Elegí una foto JPG, PNG, WebP o AVIF de hasta 5 MB.");
  analyzing = true;
  try {
    const normalized = await sharp(bytes, { limitInputPixels: 40_000_000 }).rotate().resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true }).png().toBuffer({ resolveWithObject: true });
    const moderation = await moderateImageBuffer(normalized.data, true);
    if (moderation.reason === "unavailable") throw new PhotoReviewError(503, "No pudimos revisar esta foto. Probá de nuevo o elegí otra.");
    if (!moderation.ok) throw new PhotoReviewError(400, "La foto contiene contenido explícito o inapropiado no permitido.", "content");
    const result = await recognizePhoto(normalized.data, signal);
    const { width, height } = normalized.info;
    const boxes = [...detectSensitiveRegions(result.lines), ...result.boxes].map((box) => {
      const x = Math.max(0, box.x - 6), y = Math.max(0, box.y - 6);
      return { x, y, width: Math.min(width - x, box.width + 12), height: Math.min(height - y, box.height + 12) };
    }).filter((box) => box.width > 0 && box.height > 0);
    const image = await paintRedactions(normalized.data, boxes, width, height);
    if (image.length > MAX_PHOTO_BYTES) throw new PhotoReviewError(400, "La imagen procesada supera el máximo de 5 MB.");
    return { image: image.toString("base64"), width, height, redactionCount: boxes.length, automaticBoxes: boxes, receipt: signPhotoReceipt({ stage: "analysis", userId, hash: photoHash(image), width, height }) };
  } finally { analyzing = false; }
}

export async function finalizePhoto(bytes: Uint8Array, token: string, boxes: RedactionBox[], userId: string) {
  const receipt = verifyPhotoReceipt(token, "analysis", userId);
  if (!receipt || receipt.hash !== photoHash(bytes)) throw new PhotoReviewError(400, "La revisión venció o la foto cambió. Volvé a seleccionar la foto.");
  const image = await paintRedactions(bytes, boxes, receipt.width, receipt.height);
  if (image.length > MAX_PHOTO_BYTES) throw new PhotoReviewError(400, "La foto supera el máximo de 5 MB.");
  const key = buildPhotoKey("image/webp");
  await storePhoto({ key, body: image, contentType: "image/webp" });
  return { key, contentType: "image/webp" as const, image: image.toString("base64"), receipt: signPhotoReceipt({ stage: "final", userId, key, hash: photoHash(image), width: receipt.width, height: receipt.height }) };
}

export async function verifyPublicationPhoto(input: { key?: string; contentType?: string; receipt?: string }, userId: string) {
  if (!input.key) return { ok: true as const, bytes: 0, width: 0, height: 0, contentType: null };
  const receipt = verifyPhotoReceipt(input.receipt ?? "", "final", userId);
  if (!receipt || receipt.key !== input.key || input.contentType !== "image/webp") return { ok: false as const, reason: "unreviewed" as const };
  const photo = await readPublicPhoto(publicPhotoUrl(input.key));
  if (!photo || photoHash(photo.bytes) !== receipt.hash) return { ok: false as const, reason: "unreadable" as const };
  return { ok: true as const, bytes: photo.bytes.length, width: receipt.width, height: receipt.height, contentType: "image/webp" as const };
}
