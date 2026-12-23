import { expect, test, type Locator, type Page } from "@playwright/test";

import {
  PHOTO_FIXTURE,
  advanceToContactStep,
  advanceToLocationStep,
  blockMapTiles,
  clickMap,
  mapContainer,
  markResolved,
  privateTokenFromSetCookie,
  publishListing,
  readPrivateToken,
  seedListing,
  uniqueTitle,
  uploadPhoto,
  type PublishedListing,
} from "./helpers/listing";

/**
 * A phone is the most likely way a notice gets published, so this suite runs
 * the same flows on a small viewport: no sideways scrolling and primary
 * controls large enough to hit.
 *
 * It also runs on the desktop project, which is why it clicks instead of
 * tapping. The assertions about size are what a thumb needs.
 */
test.describe("small viewport", () => {
  test("the home page fits and displays a notice", async ({ page, request }) => {
    let listing: PublishedListing | undefined;

    try {
      listing = await seedListing(page, {
        title: uniqueTitle("Vista adaptable"),
      });

      await page.goto("/");

      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await page.evaluate(() => window.scrollTo(0, 400));
      await expect(page.getByRole("banner")).toHaveAttribute("data-compact", "true");
      // Publishing is available in the footer and beside the wordmark after the
      // header condenses. The signed-in view should not offer a second sign-in.
      await expect(
        page.getByRole("banner").getByRole("link", { name: "Publicar" }),
      ).toBeVisible();
      await expect(page.getByRole("banner").getByRole("button", { name: "Entrar" })).toHaveCount(0);

      await expectNoSidewaysScroll(page);

      const notice = page
        .getByRole("list", { name: "Avisos publicados" })
        .getByRole("listitem")
        .filter({ hasText: listing.title });

      await expect(notice).toHaveCount(1);
      await expect(notice).toBeVisible();
    } finally {
      if (listing) await deleteListingAndVerify(request, listing);
    }
  });

  test("the search box is usable and big enough to hit", async ({ page }) => {
    await page.goto("/");

    const input = page.getByPlaceholder("Buscar objeto, mascota o zona");

    await input.scrollIntoViewIfNeeded();
    await input.fill("gato");

    await expectMinimumTouchTarget(input, "campo de búsqueda");

    const searchButton = page.getByRole("search").getByRole("button", { name: "Buscar" });
    await expectMinimumTouchTarget(searchButton, "botón Buscar");
    await searchButton.click();

    await expect(page).toHaveURL(/q=gato/);
  });

  test("the publish form works on a phone, map included", async ({ page, request }) => {
    const title = uniqueTitle("Perro de la tarde");
    let listingId: string | undefined;
    let token: string | undefined;

    try {
      await page.goto("/publish");
      await blockMapTiles(page);

      await page.getByText("Lo encontré", { exact: true }).click();

      await page.getByLabel("Título del aviso").fill(title);
      await page
        .getByLabel("Descripción y detalles")
        .fill("Lo encontré en la plaza, es tranquilo y tiene collar verde.");
      await advanceToLocationStep(page);
      await page.getByLabel("Ubicación (texto)").fill("Plaza San Martín");

      // The map is big enough to aim at with a finger.
      await expect(mapContainer(page)).toBeVisible();

      const box = await mapContainer(page).boundingBox();

      expect(box?.width ?? 0).toBeGreaterThan(200);
      expect(box?.height ?? 0).toBeGreaterThan(150);

      await clickMap(page, { x: 0.5, y: 0.5 });

      // The zone controls appear when asked for.
      await page
        .getByRole("button", { name: "Rango aproximado", exact: true })
        .click();
      await expect(page.getByRole("button", { name: "300 m 3 cuadras" })).toBeVisible();
      await advanceToContactStep(page);
      await page.getByLabel("WhatsApp").fill("3415556161");

      await expectNoSidewaysScroll(page);

      await uploadPhoto(page, PHOTO_FIXTURE);

      const publishButton = page.getByRole("button", { name: "Publicar aviso" });
      await publishButton.scrollIntoViewIfNeeded();
      await expectMinimumTouchTarget(publishButton, "botón Publicar aviso");
      const created = page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname === "/api/posts" &&
          response.request().method() === "POST",
      );
      await publishButton.click();
      const response = await created;
      const responseBody = await response.text();
      expect(response.status(), responseBody).toBe(201);
      listingId = (JSON.parse(responseBody) as { id: string }).id;
      token = privateTokenFromSetCookie((await response.allHeaders())["set-cookie"]) || undefined;
      expect(token, "the create response should include the private delete token").toBeTruthy();

      await page.waitForURL("**/published**");
      await expect(
        page.getByRole("heading", { name: "Enlace privado de tu aviso" }),
      ).toBeVisible();

      // The visible private link must match the token the API set for this tab.
      expect(await readPrivateToken(page)).toBe(token);
      const id = listingId;

      await expect(page.getByRole("textbox", { name: "Enlace privado", exact: true })).toBeVisible();

      // The cleanup below also checks that the deleted notice can no longer be opened.
      expect(id).toBeTruthy();
    } finally {
      if (listingId) {
        token ??= await readPrivateToken(page).catch(() => undefined);
        if (!token) {
          throw new Error(`Could not clean up published notice ${listingId}: private token is unavailable.`);
        }

        await deleteListingAndVerify(request, { id: listingId, token });
      }
    }
  });

  test("a notice reads well on a phone", async ({ page, request }) => {
    let listing: PublishedListing | undefined;

    try {
      listing = await seedListing(page, {
        title: uniqueTitle("Gorro de lana"),
        description: "Gorro de lana gris, lo perdí cerca de la terminal.",
        contact: "3415555252",
        contactKind: "WHATSAPP",
        photo: PHOTO_FIXTURE,
      });

      await blockMapTiles(page);
      await page.context().clearCookies();
      await page.goto(listing.path);

      await expect(page.getByRole("heading", { level: 1 })).toHaveText(listing.title);
      await expect(page.getByRole("button", { name: "Ver contacto" })).toBeVisible();
      await expect(page.getByRole("button", { name: "Compartir" })).toBeVisible();

      await expectNoSidewaysScroll(page);

      // The photo is not taller than a phone screen.
      const photo = await page
        .getByRole("img", { name: listing.title })
        .first()
        .boundingBox();

      expect(photo?.height ?? 0).toBeLessThan(1_200);
    } finally {
      if (listing) await deleteListingAndVerify(request, listing);
    }
  });

  test("the private link page works on a phone", async ({ page, request }) => {
    let listing: PublishedListing | undefined;

    try {
      listing = await seedListing(page, {
        title: uniqueTitle("Paraguas azul"),
      });

      await page.goto(`/post/${listing.id}/delete?token=${listing.token}`);

      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

      const button = page.getByRole("button", { name: "Cerrar aviso" });

      await expectMinimumTouchTarget(button, "botón Cerrar aviso");

      await markResolved(page);
      await expect(page.getByText("Marcado como resuelto.")).toBeVisible();

      await expectNoSidewaysScroll(page);
    } finally {
      if (listing) await deleteListingAndVerify(request, listing);
    }
  });

  test("publishing from a phone stores the notice the same way", async ({ page, request }) => {
    let listing: PublishedListing | undefined;

    try {
      listing = await publishListing(page, {
        title: uniqueTitle("Bicicleta de un rodado"),
        description: "Bicicleta de un rodado, la perdí en la plaza.",
        locationKind: "ROUTE",
      });

      await expectNoSidewaysScroll(page);

      await page.goto(listing.path);

      await expect(page.getByRole("heading", { level: 1 })).toHaveText(listing.title);
      await expect(page.getByText("Línea de colectivo", { exact: true })).toBeVisible();
    } finally {
      if (listing) await deleteListingAndVerify(request, listing);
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

async function expectMinimumTouchTarget(
  locator: Locator,
  description: string,
): Promise<void> {
  const box = await locator.boundingBox();

  expect(box, `${description} should have a measurable target`).not.toBeNull();
  expect(box?.width ?? 0, `${description} must be at least 44 px wide`).toBeGreaterThanOrEqual(44);
  expect(box?.height ?? 0, `${description} must be at least 44 px tall`).toBeGreaterThanOrEqual(44);
}

/** Deletes one test notice and confirms it cannot be deleted or opened again. */
async function deleteListingAndVerify(
  request: Page["request"],
  listing: Pick<PublishedListing, "id" | "token">,
): Promise<void> {
  const response = await request.delete(`/api/posts/${listing.id}`, {
    headers: { "x-delete-token": listing.token },
  });

  expect(response.status(), `delete notice ${listing.id}`).toBe(200);

  const deletedAgain = await request.delete(`/api/posts/${listing.id}`, {
    headers: { "x-delete-token": listing.token },
  });
  expect(deletedAgain.status(), `notice ${listing.id} should stay deleted`).toBe(404);

  const detail = await request.get(`/post/${listing.id}`);
  expect(detail.status(), `deleted notice ${listing.id} should not be public`).toBe(404);
}
