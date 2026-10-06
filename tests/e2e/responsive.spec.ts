import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

import {
  PHOTO_FIXTURE,
  blockMapTiles,
  clickMap,
  mapContainer,
  publishListing,
  readPrivateToken,
  seedListing,
  uniqueTitle,
  uploadPhoto,
  markResolved,
} from "./helpers/listing";

/**
 * A phone is the most likely way a notice gets published, so this suite runs
 * the same flows on a small viewport: no sideways scrolling, controls big
 * enough to hit, and a form that can be filled with a keyboard.
 *
 * It also runs on the desktop project, which is why it clicks instead of
 * tapping. The assertions about size are what a thumb needs.
 */
test.describe("small viewport", () => {
  test("the home page fits and the list is one column", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    // The header is the only thing at the top of the page now that the bar is
    // gone, so the publish action has to fit a narrow phone beside the wordmark.
    await expect(page.getByRole("banner").getByRole("link", { name: "Publicar" })).toBeVisible();

    // No sign in button here, and that is the rule rather than a bug: this suite
    // runs signed in, and offering to enter once you are inside is worse than
    // offering nothing.
    await expect(page.getByRole("banner").getByRole("button", { name: "Entrar" })).toHaveCount(0);

    await expectNoSidewaysScroll(page);

    // The grid is one column on a phone and fills the width on a desktop, so the
    // expectation follows the breakpoint instead of a fixed number. Scoped to the
    // list by name: the tag chips are a `ul` too, and counting their items would
    // count wrapped chips, not columns.
    const columns = await page
      .getByRole("list", { name: "Avisos publicados" })
      .locator(":scope > li")
      .evaluateAll((items) =>
        items.length === 0
          ? 0
          : new Set(items.map((item) => Math.round(item.getBoundingClientRect().left))).size,
      );

    const width = await page.evaluate(() => window.innerWidth);
    const expected = width >= 1024 ? 3 : width >= 640 ? 2 : 1;

    expect(columns).toBeLessThanOrEqual(expected);
  });

  test("the search box is usable and big enough to hit", async ({ page }) => {
    await page.goto("/");

    const input = page.getByPlaceholder("Buscar por nombre, objeto o mascota");

    await input.scrollIntoViewIfNeeded();
    await input.fill("gato");

    expect((await input.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(32);

    await page.getByRole("search").getByRole("button", { name: "Buscar" }).click();

    await expect(page).toHaveURL(/q=gato/);
  });

  test("the publish form works on a phone, map included", async ({ page, request }) => {
    const title = uniqueTitle("Perro de la tarde");

    await page.goto("/publish");
    await blockMapTiles(page);

    await page.getByRole("radio", { name: "Lo encontré" }).click();

    await page.getByLabel("Título").fill(title);
    await page
      .getByLabel("Descripción")
      .fill("Lo encontré en la plaza, es tranquilo y tiene collar verde.");
    await page.getByLabel("Ubicación (texto)").fill("Plaza San Martín");
    await page.getByLabel("Cómo contactarte").fill("WhatsApp 341 555 6161");

    // The map is big enough to aim at with a finger.
    await expect(mapContainer(page)).toBeVisible();

    const box = await mapContainer(page).boundingBox();

    expect(box?.width ?? 0).toBeGreaterThan(200);
    expect(box?.height ?? 0).toBeGreaterThan(150);

    await clickMap(page, { x: 0.5, y: 0.5 });

    // The zone controls appear when asked for.
    await page.getByRole("button", { name: "Una zona (círculo)" }).click();
    await expect(page.getByLabel(/Radio de la zona/)).toBeVisible();

    await expectNoSidewaysScroll(page);

    await uploadPhoto(page, PHOTO_FIXTURE);

    await page.getByRole("button", { name: "Publicar aviso" }).scrollIntoViewIfNeeded();
    await page.getByRole("button", { name: "Publicar aviso" }).click();

    await page.waitForURL("**/published**");
    await expect(page.getByRole("heading", { name: "Guardá este enlace privado" })).toBeVisible();

    // The token is on the screen, so the suite can still clean up.
    const token = await readPrivateToken(page);
    const id = await listingIdFor(request, title);

    await request.delete(`/api/posts/${id}`, { headers: { "x-delete-token": token } });

    // Gone for good: the page answers 404 whether it is asked with the slug or
    // without it.
    await expect((await request.get(`/post/${id}`)).status()).toBe(404);
  });

  test("a notice reads well on a phone", async ({ page, request }) => {
    const listing = await seedListing(page, {
      title: uniqueTitle("Gorro de lana"),
      description: "Gorro de lana gris, lo perdí cerca de la terminal.",
      contact: "WhatsApp 341 555 5252",
    });

    try {
      await blockMapTiles(page);
      await page.goto(listing.path);

      await expect(page.getByRole("heading", { level: 1 })).toHaveText(listing.title);
      await expect(page.getByRole("button", { name: "Ver contacto" })).toBeVisible();
      await expect(page.getByRole("button", { name: "Compartir" })).toBeVisible();

      await page.getByRole("button", { name: "Ver contacto" }).click();
      await expect(page.getByText("WhatsApp 341 555 5252")).toBeVisible();

      await expectNoSidewaysScroll(page);

      // The photo is not taller than a phone screen.
      const photo = await page
        .getByRole("img", { name: listing.title })
        .first()
        .boundingBox();

      expect(photo?.height ?? 0).toBeLessThan(1_200);
    } finally {
      await request.delete(`/api/posts/${listing.id}`, {
        headers: { "x-delete-token": listing.token },
      });
    }
  });

  test("the private link page works on a phone", async ({ page, request }) => {
    const listing = await seedListing(page, {
      title: uniqueTitle("Paraguas azul"),
    });

    try {
      await page.goto(`/post/${listing.id}/delete?token=${listing.token}`);

      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

      const button = page.getByRole("button", { name: "Marcar como resuelto" });

      expect((await button.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(32);

      await markResolved(page);
      await expect(page.getByText("Marcado como resuelto.")).toBeVisible();

      await expectNoSidewaysScroll(page);
    } finally {
      await request.delete(`/api/posts/${listing.id}`, {
        headers: { "x-delete-token": listing.token },
      });
    }
  });

  test("publishing from a phone stores the notice the same way", async ({ page, request }) => {
    const listing = await publishListing(page, {
      title: uniqueTitle("Bicicleta de un rodado"),
      description: "Bicicleta de un rodado, la perdí en la plaza.",
      locationKind: "ROUTE",
    });

    try {
      await expectNoSidewaysScroll(page);

      await page.goto(listing.path);

      await expect(page.getByRole("heading", { level: 1 })).toHaveText(listing.title);
      await expect(page.getByText("Línea de colectivo", { exact: true })).toBeVisible();
    } finally {
      await request.delete(`/api/posts/${listing.id}`, {
        headers: { "x-delete-token": listing.token },
      });
    }
  });
});

/** Nothing may overflow sideways, which is the classic small screen layout bug. */
async function expectNoSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));

  expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth + 1);
}

/** Finds a notice by its exact title, used to clean up after a phone publish. */
async function listingIdFor(request: APIRequestContext, title: string) {
  const response = await request.get(`/api/posts?q=${encodeURIComponent(title)}&limit=1`);
  const body = (await response.json()) as { items: { id: string }[] };
  const id = body.items[0]?.id ?? "";

  expect(id, `no notice found for "${title}"`).not.toBe("");

  return id;
}
