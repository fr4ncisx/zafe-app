import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ env: { TOKEN_SECRET: Buffer.alloc(32, 43).toString("base64") } }));

import { photoHash, signPhotoReceipt, verifyPhotoReceipt } from "./photo-receipt";

afterEach(() => vi.useRealTimers());

describe("photo review receipts", () => {
  const claims = { stage: "analysis" as const, userId: "owner", hash: photoHash(Buffer.from("reviewed bytes")), width: 500, height: 300 };

  it("accepts only the intended owner and processing stage", () => {
    const token = signPhotoReceipt(claims);
    expect(verifyPhotoReceipt(token, "analysis", "owner")?.hash).toBe(claims.hash);
    expect(verifyPhotoReceipt(token, "analysis", "other")).toBeNull();
    expect(verifyPhotoReceipt(token, "final", "owner")).toBeNull();
  });

  it("rejects tampered, oversized and malformed tokens", () => {
    const token = signPhotoReceipt(claims);
    const [payload, signature] = token.split(".");
    const altered = Buffer.from(JSON.stringify({ ...claims, userId: "other" })).toString("base64url");
    expect(verifyPhotoReceipt(`${altered}.${signature}`, "analysis", "other")).toBeNull();
    expect(verifyPhotoReceipt(`${payload}.invalid`, "analysis", "owner")).toBeNull();
    expect(verifyPhotoReceipt("x".repeat(5000), "analysis", "owner")).toBeNull();
    expect(verifyPhotoReceipt("invalid", "analysis", "owner")).toBeNull();
  });

  it("expires analysis after fifteen minutes", () => {
    vi.useFakeTimers();
    const token = signPhotoReceipt(claims);
    vi.advanceTimersByTime(15 * 60_000);
    expect(verifyPhotoReceipt(token, "analysis", "owner")).toBeNull();
  });

  it("keeps finalized receipts valid for draft recovery for seven days", () => {
    vi.useFakeTimers();
    const token = signPhotoReceipt({ ...claims, stage: "final", key: "2026/11/photo.webp" });
    vi.advanceTimersByTime(6 * 24 * 60 * 60_000);
    expect(verifyPhotoReceipt(token, "final", "owner")?.key).toBe("2026/11/photo.webp");
    vi.advanceTimersByTime(24 * 60 * 60_000);
    expect(verifyPhotoReceipt(token, "final", "owner")).toBeNull();
  });
});
