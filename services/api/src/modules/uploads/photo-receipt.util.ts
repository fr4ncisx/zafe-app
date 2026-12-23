import { createHash } from "node:crypto";

import { hmacSha256Hex, safeEqualHex } from "../../core/crypto.util";

export type ReceiptPayload = {
  stage: "analysis" | "final";
  userId: string;
  hash: string;
  width: number;
  height: number;
  key?: string;
  exp: number;
};

export function sha256Hex(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

export function signReceipt(secretBase64: string, payload: ReceiptPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = hmacSha256Hex(secretBase64, `photo-receipt:${encoded}`);
  return `${encoded}.${sig}`;
}

export function verifyReceipt(
  secretBase64: string,
  token: string,
  expectedStage: "analysis" | "final",
  expectedUserId: string,
): ReceiptPayload | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = hmacSha256Hex(secretBase64, `photo-receipt:${encoded}`);
  if (!safeEqualHex(sig, expectedSig)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as ReceiptPayload;
    if (
      parsed.stage !== expectedStage ||
      parsed.userId !== expectedUserId ||
      typeof parsed.exp !== "number" ||
      parsed.exp <= Date.now()
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
