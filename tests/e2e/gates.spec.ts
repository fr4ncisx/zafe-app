import { expect, test } from "@playwright/test";

import { uniqueTitle } from "./helpers/listing";

/**
 * The two gated routes.
 *
 * Both answers are asserted through the api rather than through the interface,
 * because that is the contract: a client cannot skip this check by not using the
 * form. Everything the visitor sees is built on top of these two answers.
 */
test.describe("gated routes", () => {
  // The whole suite runs with a session, because publishing needs one. These are
  // the tests that check what happens without it, so this file opts out. Without
  // this line they would be asserting that an authenticated caller gets a 401,
  // which is not a contract anything should have.
  test.use({ storageState: { cookies: [], origins: [] } });

  test("publishing without a session answers 401 and creates nothing", async ({
    request,
  }) => {
    const response = await request.post("/api/posts", {
      data: {
        type: "LOST",
        title: uniqueTitle("No deberia publicarse"),
        description: "Este aviso nunca deberia existir si el porton esta cerrado.",
        locationLabel: "Centro, Santa Fe",
        locationKind: "POINT",
        lat: -31.6333,
        lng: -60.7,
        contact: "3415550000",
      contactKind: "WHATSAPP",
        photoKey: "2026/10/no-existe.jpg",
      },
    });

    expect(response.status()).toBe(401);

    const body = await response.json();

    // The answer names what to do, not the mechanism that refused it. The body
    // carries `status` because that is the shape of problem+json, so the check is
    // on the words a visitor reads.
    expect(body.title).toMatch(/Necesit.s entrar/i);
    expect(`${body.title} ${body.detail}`).not.toMatch(/cookie|jwt|token|401/i);

    // And nothing was written.
    const listings = await request.get("/api/posts?q=No%20deberia%20publicarse");

    expect((await listings.json()).total).toBe(0);
  });

  test("revealing a contact without a session answers 401 before touching the listing", async ({
    request,
  }) => {
    // A well formed id that belongs to nobody. The gate runs before the listing
    // is read, so the answer is 401 and not the 404 this would otherwise be. That
    // ordering is the point: an accountless visitor learns nothing about which
    // ids exist.
    const response = await request.post(`/api/contact/${crypto.randomUUID()}`);

    expect(response.status()).toBe(401);

    // And nothing about a contact, or about anything else, crosses the wire.
    expect(await response.text()).not.toContain("341");
  });

  test("the check runs after the limits, so a flood cannot spend a session's budget", async ({
    request,
  }) => {
    // One refused call still answers 401 and not 429, and it carries the limit
    // headers, which means the limiter ran before the gate and not instead of it.
    // The counts themselves are not asserted: the browser suite runs with the
    // limits relaxed, so a remaining count here would be the escape hatch.
    const first = await request.post("/api/posts", { data: {} });

    expect(first.status()).toBe(401);
    expect(first.headers()["x-ratelimit-limit"]).toBeTruthy();
    expect(first.headers()["x-ratelimit-remaining"]).toBeTruthy();
  });

  test("the callback refuses a code it cannot exchange and never redirects off site", async ({
    page,
  }) => {
    // No code at all: the visitor gets a sentence, not a broken session.
    const missing = await page.goto("/auth/callback");

    expect(missing?.status()).toBe(200);
    await expect(page).toHaveURL(/\?error=/);

    // A `next` pointing somewhere else is ignored rather than followed.
    await page.goto("/auth/callback?code=inventado&next=https://ejemplo.com/atras");

    // The exchange failed because nobody started a flow, which is the point: the
    // browser lands on this site with a sentence and not on anybody's.
    expect(page.url()).toContain("/?error=");
    expect(page.url()).not.toContain("ejemplo.com");
  });
});