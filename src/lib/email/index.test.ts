import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({
  env: {
    NODE_ENV: "test",
    RESEND_API_KEY: "",
    EMAIL_FROM: "test@zafe.app",
  },
}));

import { sendMagicLinkEmail } from "./index";

describe("sendMagicLinkEmail", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("succeeds in development/test fallback mode", async () => {
    const consoleSpy = vi.spyOn(console, "info").mockImplementation(() => {});
    const result = await sendMagicLinkEmail({
      to: "user@example.com",
      magicLinkUrl: "http://localhost:3000/auth/callback?magic_token=xyz",
    });

    expect(result.success).toBe(true);
    expect(consoleSpy).toHaveBeenCalledWith(
      expect.stringContaining("[email] Magic link for user@example.com:"),
    );
  });
});

