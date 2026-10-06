import { expect, test, type Page } from "@playwright/test";

import {
  deleteAll,
  seedListing,
  uniqueTitle,
  type PublishedListing,
} from "./helpers/listing";

/**
 * Live updates.
 *
 * The stream is real: an `EventSource` on the page, a route that polls the
 * database, and a button that refreshes. Everything here goes through the browser
 * rather than calling the route directly, because the half of this that can break
 * without any visible symptom is the framing, and framing only breaks in a
 * browser that is listening for it.
 */
test.describe("live updates", () => {
  // The stream polls every three seconds, so nothing here is instantaneous.
  const SETTLE = { timeout: 20_000 };

  // Every aviso this file publishes, removed at the end of the test that made it.
  // The suite shares one database, so a leftover with a similar title is what turns
  // a strict locator into an ambiguous one.
  let published: PublishedListing[] = [];

  // Seeded through the page, like every other helper: seeding goes through
  // `POST /api/posts`, which is behind an account.
  const publish = async (
    page: Page,
    overrides: Parameters<typeof seedListing>[1],
  ) => {
    const listing = await seedListing(page, overrides);
    published.push(listing);

    return listing;
  };

  test.afterEach(async ({ request }) => {
    await deleteAll(request, published);
    published = [];
  });

  test("says nothing until something is published, then says how much", async ({
    page,
  }) => {
    // Published before the page opens, so only the stream can know about the next.
    await publish(page, {
      title: uniqueTitle("Gato perdido antes de abrir"),
      type: "LOST",
    });

    await page.goto("/");

    // The region is in the tree from the start and empty, so a screen reader has
    // something to observe when it fills.
    await expect(page.locator('div[aria-live="polite"]')).toHaveCount(1);
    await expect(
      page.getByRole("button", { name: /avisos? nuevos? en/ }),
    ).toHaveCount(0);

    const later = await publish(page, {
      title: uniqueTitle("Gato perdido despues de abrir"),
      type: "LOST",
    });

    const pill = page.getByRole("button", { name: /avisos? nuevos? en Perdidos/ });

    await expect(pill).toBeVisible(SETTLE);

    // Pressing it refreshes the list and clears the count.
    await pill.click();

    await expect(pill).toHaveCount(0);
    await expect(
      page.getByRole("heading", { level: 2, name: later.title }),
    ).toBeVisible();
  });

  test("does not count the other tab's avisos", async ({ page }) => {
    await page.goto("/posts/found");

    await publish(page, {
      title: uniqueTitle("Perdido que no va en esta pestana"),
      type: "LOST",
    });

    // The poll has run several times by now. A pill here would mean the count
    // crossed tabs, which is the one thing it must never do.
    await expect(
      page.getByRole("button", { name: /avisos? nuevos? en/ }),
    ).toHaveCount(0, SETTLE);

    await expect(
      page.getByRole("navigation", { name: "Tipo de aviso" }).getByRole("link", {
        name: /Encontrados/,
      }),
    ).toHaveAttribute("aria-current", "page");
  });

  test("does not count an aviso that arrived before the page opened", async ({
    page,
  }) => {
    const listing = await publish(page, {
      title: uniqueTitle("Ya estaba antes de abrir"),
      type: "LOST",
    });

    await page.goto("/");

    // A visitor who opens the site is not told about the thousand avisos already
    // published. The stream starts from now.
    await expect(
      page.getByRole("button", { name: /avisos? nuevos? en/ }),
    ).toHaveCount(0, SETTLE);

    // And the aviso is simply in the list, which is the whole point.
    await expect(
      page.getByRole("heading", { level: 2, name: listing.title }),
    ).toBeVisible();
  });

  test("works from the keyboard and says which tab it means", async ({
    page,
  }) => {
    await page.goto("/posts/found");

    const listing = await publish(page, {
      title: uniqueTitle("Encontrado con teclado"),
      type: "FOUND",
    });

    const pill = page.getByRole("button", { name: "1 aviso nuevo en Encontrados" });

    await expect(pill).toBeVisible(SETTLE);

    // The whole path works without a pointer.
    await pill.focus();
    await expect(pill).toBeFocused();
    await page.keyboard.press("Enter");

    await expect(pill).toHaveCount(0);
    await expect(
      page.getByRole("heading", { level: 2, name: listing.title }),
    ).toBeVisible();
  });
});