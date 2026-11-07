import { expect, test } from "@playwright/test";

import {
  blockMapTiles,
  deleteAll,
  fillPublishForm,
  publishListing,
  seedListing,
  stubGeocoder,
  uniqueTitle,
  type PublishedListing,
} from "./helpers/listing";

/**
 * The account as it is, not as the copy remembered it.
 *
 * Phase 4 gated publishing and contact reveal behind a magic-link account, but
 * five places on the site still said there was no account at all. A visitor who
 * reads "sin cuenta" and meets a sign in dialog was lied to, so this suite pins
 * the true sentences: publishing names the account, the private link is the way
 * back in from any browser, and "Mis avisos" is where a signed-in owner finds
 * their notices when the link is gone.
 */
test.describe("the account, told truthfully", () => {
  test("the publish page names the account", async ({ page }) => {
    await page.context().clearCookies();
    await fillPublishForm(page, { photo: null });

    await expect(
      page.getByText(/Al publicar, iniciás sesión con Google o por correo/i),
    ).toBeVisible();
    await expect(
      page.getByText(/Para borrarlo, guardá el enlace privado que aparece al publicar/i),
    ).toBeVisible();
    await expect(page.getByText(/Sin cuenta/)).toHaveCount(0);
  });

  test("publishing shows the private link and the way back without it", async ({
    page,
  }) => {
    await stubGeocoder(page);
    await blockMapTiles(page);

    const listing = await publishListing(page, {
      title: uniqueTitle("Aviso con duenio"),
    });

    try {
      await expect(page.getByRole("heading", { name: /enlace privado/i })).toBeVisible();
      await expect(page.getByText(/no hay cuentas/)).toHaveCount(0);

      await page.evaluate(() => window.scrollTo(0, 400));
      await expect(page.getByRole("banner")).toHaveAttribute("data-compact", "true");
      await page.locator('header button[aria-haspopup="menu"]').click();
      const mine = page.getByRole("menuitem", { name: "Mis avisos" });

      await expect(mine).toBeVisible();

      await mine.click();
      await expect(page.getByText(listing.title)).toBeVisible();
      expect((await page.request.get(listing.path)).status()).toBe(200);
    } finally {
      await deleteAll(page.request, [listing]);
    }
  });

  test("my notices list what the account published", async ({ page }) => {
    const listing: PublishedListing = await seedListing(page, {
      title: uniqueTitle("Aviso propio"),
    });

    try {
      await page.goto("/my-listings");

      await expect(page.getByText(listing.title)).toBeVisible();
    } finally {
      await deleteAll(page.request, [listing]);
    }
  });

  test.describe("unauthenticated", () => {
    test.use({ storageState: { cookies: [], origins: [] } });

    test("a stranger sees the door, never somebody else's list", async ({ page }) => {
      await page.goto("/my-listings");

      await expect(page.getByText(/Entrá con tu cuenta/)).toBeVisible();
    });

    test("without an account, my notices asks to sign in", async ({ page }) => {
      await page.goto("/my-listings");

      await expect(page.getByText(/Entrá con tu cuenta/)).toBeVisible();
      await expect(page.getByRole("main").getByRole("button", { name: "Entrar" })).toBeVisible();
    });
  });
});
