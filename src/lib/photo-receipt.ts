import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env";

type PhotoReceipt = { stage: "analysis" | "final"; userId: string; hash: string; width: number; height: number; key?: string; expires: number; version: 1 };

export function photoHash(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

function signature(payload: string): Buffer {
  return createHmac("sha256", Buffer.from(env.TOKEN_SECRET, "base64")).update(`photo-review-v1:${payload}`).digest();
}

export function signPhotoReceipt(input: Omit<PhotoReceipt, "expires" | "version">): string {
  const payload = Buffer.from(JSON.stringify({ ...input, version: 1, expires: Date.now() + (input.stage === "analysis" ? 15 * 60_000 : 7 * 24 * 60 * 60_000) })).toString("base64url");
  return `${payload}.${signature(payload).toString("base64url")}`;
}

export function verifyPhotoReceipt(token: string, stage: PhotoReceipt["stage"], userId: string): PhotoReceipt | null {
  if (token.length > 4096) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const expected = signature(parts[0]);
  const supplied = Buffer.from(parts[1], "base64url");
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) return null;
  try {
    const data = JSON.parse(Buffer.from(parts[0], "base64url").toString()) as PhotoReceipt;
    return data.version === 1 && data.stage === stage && data.userId === userId && data.expires > Date.now() ? data : null;
  } catch { return null; }
}
