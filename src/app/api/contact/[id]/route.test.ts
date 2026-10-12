import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

const mocks = vi.hoisted(() => ({
  checkBlacklistedRequest: vi.fn<
    (request: Request) => Promise<Response | null>
  >(),
  unauthorized: vi.fn<() => Response>(),
  withRateLimit: vi.fn<
    (
      request: Request,
      name: "contactByListing" | "contactByIp",
      identifier: string,
      handler: () => Promise<Response>,
    ) => Promise<Response>
  >(),
  getClientIp: vi.fn<(headers: Headers) => string>(),
  contactByListing: vi.fn<(listingId: string) => string>(),
  contactByIp: vi.fn<(ip: string) => string>(),
  readSession: vi.fn<
    () => Promise<{ userId: string; email: string | null } | null>
  >(),
  revealContact: vi.fn<
    (
      listingId: string,
    ) => Promise<
      | { ok: true; contact: string; contactKind: string | null }
      | { ok: false; reason: "not-found" | "corrupted" }
    >
  >(),
}));

vi.mock("@/lib/guards", () => ({
  checkBlacklistedRequest: mocks.checkBlacklistedRequest,
  unauthorized: mocks.unauthorized,
  withRateLimit: mocks.withRateLimit,
}));

vi.mock("@/lib/rate-limit", () => ({
  getClientIp: mocks.getClientIp,
  rateLimitKey: {
    contactByListing: mocks.contactByListing,
    contactByIp: mocks.contactByIp,
  },
}));

vi.mock("@/lib/supabase/server", () => ({
  readSession: mocks.readSession,
}));

vi.mock("@/services/listing-lifecycle", () => ({
  revealContact: mocks.revealContact,
}));

const listingId = "11111111-1111-4111-8111-111111111111";

function request(): Request {
  return new Request(`http://localhost/api/contact/${listingId}`, {
    method: "POST",
  });
}

function context(id: string): { params: Promise<{ id: string }> } {
  return { params: Promise.resolve({ id }) };
}

describe("POST /api/contact/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.checkBlacklistedRequest.mockResolvedValue(null);
    mocks.unauthorized.mockImplementation(() => new Response(null, { status: 401 }));
    mocks.withRateLimit.mockImplementation(
      async (_request, _name, _identifier, handler) => handler(),
    );
    mocks.getClientIp.mockReturnValue("192.0.2.10");
    mocks.contactByListing.mockImplementation((id) => `listing:${id}`);
    mocks.contactByIp.mockImplementation((ip) => `ip:${ip}`);
    mocks.readSession.mockResolvedValue(null);
    mocks.revealContact.mockResolvedValue({
      ok: true,
      contact: "+54 342 555 0101",
      contactKind: "WHATSAPP",
    });
    vi.spyOn(console, "info").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("rejects an invalid listing id before reading the session", async () => {
    const response = await POST(request(), context("invalid-id"));

    expect(response.status).toBe(400);
    expect(mocks.readSession).not.toHaveBeenCalled();
    expect(mocks.revealContact).not.toHaveBeenCalled();
    expect(mocks.withRateLimit).not.toHaveBeenCalled();
  });

  it("requires a session and does not reveal the contact when signed out", async () => {
    const response = await POST(request(), context(listingId));

    expect(response.status).toBe(401);
    expect(mocks.readSession).toHaveBeenCalledOnce();
    expect(mocks.revealContact).not.toHaveBeenCalled();
  });

  it("returns the contact with private no-store caching for a signed-in visitor", async () => {
    mocks.readSession.mockResolvedValue({
      userId: "22222222-2222-4222-8222-222222222222",
      email: null,
    });

    const response = await POST(request(), context(listingId));

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store, private");
    expect(await response.json()).toEqual({
      contact: "+54 342 555 0101",
      contactKind: "WHATSAPP",
    });
    expect(mocks.revealContact).toHaveBeenCalledWith(listingId);
  });
});
