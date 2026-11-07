import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/guards", () => ({
  checkBlacklistedRequest: async () => null,
  ipIdentifier: () => "test",
  unauthorized: () => Response.json({ detail: "Sign in required" }, { status: 401 }),
  withRateLimit: vi.fn(async (_request: Request, _name: string, _identifier: string, handler: () => Promise<Response>) => handler()),
}));
vi.mock("@/lib/auth", () => ({ readSession: vi.fn().mockResolvedValue({ userId: "owner" }) }));
vi.mock("@/lib/blacklist", () => ({ recordNsfwStrike: vi.fn().mockResolvedValue({ blocked: false, strikes: 1 }) }));
vi.mock("@/lib/rate-limit", () => ({ getClientIp: () => "127.0.0.1" }));
vi.mock("@/services/photo-review", () => ({
  PhotoReviewError: class extends Error { constructor(public status: number, message: string) { super(message); } },
  analyzePhoto: vi.fn().mockResolvedValue({ image: "redacted", receipt: "signed", width: 100, height: 100, redactionCount: 1 }),
  finalizePhoto: vi.fn().mockResolvedValue({ key: "final.webp", contentType: "image/webp", receipt: "publication" }),
}));

import { POST as analyze } from "./analyze/route";
import { POST as finalize } from "./finalize/route";
import { POST as presign } from "./presign/route";
import { POST as direct } from "./direct/route";
import { readSession } from "@/lib/auth";
import { analyzePhoto, finalizePhoto } from "@/services/photo-review";
import { withRateLimit } from "@/lib/guards";

beforeEach(() => { vi.clearAllMocks(); vi.mocked(readSession).mockResolvedValue({ userId: "owner", email: null }); });

describe("photo review API", () => {
  it("applies the request limit before spending an authentication request", async () => {
    vi.mocked(withRateLimit).mockResolvedValueOnce(new Response(null, { status: 429 }));
    expect((await analyze(new Request("http://localhost/api/uploads/analyze", { method: "POST", body: "test" }))).status).toBe(429);
    expect(readSession).not.toHaveBeenCalled();
  });
  it("requires verified authentication before accepting image bytes", async () => {
    vi.mocked(readSession).mockResolvedValue(null);
    expect((await analyze(new Request("http://localhost/api/uploads/analyze", { method: "POST", body: "image" }))).status).toBe(401);
    expect(analyzePhoto).not.toHaveBeenCalled();
  });

  it("refuses oversized bodies before analysis", async () => {
    const response = await analyze(new Request("http://localhost/api/uploads/analyze", { method: "POST", headers: { "content-length": "6000000" }, body: "test" }));
    expect(response.status).toBe(413);
    expect(analyzePhoto).not.toHaveBeenCalled();
  });

  it("returns only a no-store review response", async () => {
    const response = await analyze(new Request("http://localhost/api/uploads/analyze", { method: "POST", body: "test" }));
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ image: "redacted", receipt: "signed", width: 100, height: 100, redactionCount: 1 });
  });

  it("rejects invalid mask geometry before finalization", async () => {
    const response = await finalize(new Request("http://localhost/api/uploads/finalize", { method: "POST", body: JSON.stringify({ image: "YWJj", receipt: "token", boxes: [{ x: -1, y: 0, width: 10, height: 10 }] }) }));
    expect(response.status).toBe(400);
    expect(finalizePhoto).not.toHaveBeenCalled();
  });

  it("closes both original-upload endpoints", async () => {
    expect((await presign()).status).toBe(410);
    expect((await direct()).status).toBe(410);
  });
});
