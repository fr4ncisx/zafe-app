import { expect, test } from "@playwright/test";

import {
  blockMapTiles,
  deleteAll,
  mapContainer,
  seedListing,
  uniqueTitle,
  type PublishedListing,
} from "./helpers/listing";

test("a maximum-zoom cluster lets the visitor choose a notice", async ({ page }) => {
  const seeded: PublishedListing[] = [];

  try {
    seeded.push(
      await seedListing(page, {
        title: uniqueTitle("Llaves en la plaza"),
        locationLabel: "Centro, Santa Fe",
        photo: null,
      }),
    );
    seeded.push(
      await seedListing(page, {
        title: uniqueTitle("Billetera en la plaza"),
        locationLabel: "Centro, Santa Fe",
        photo: null,
      }),
    );

    await page.setViewportSize({ width: 1280, height: 800 });
    await blockMapTiles(page);
    await page.goto("/map");
    await expect(mapContainer(page)).toBeVisible();
    await expect(page.getByText("Cargando mapa de avisos…")).toHaveCount(0);

    const clusters = page
      .locator(".leaflet-marker-icon")
      .filter({ has: page.locator(".zafe-map-cluster") });
    const panel = page.getByRole("region", { name: /avisos en esta zona/i });

    await expect(clusters.first()).toBeVisible();
    await clusters.first().click();
    await expect(panel).toHaveCount(0);

    // The cluster is centered on two notices at the same coordinates, so its
    // first click reaches the map's maximum zoom. Clicking again opens the
    // chooser only after that expansion is complete.
    await clusters.first().click();

    await expect(panel).toBeVisible();

    for (const listing of seeded) {
      await expect(panel.getByRole("link").filter({ hasText: listing.title })).toBeVisible();
    }

    await panel.getByRole("link").filter({ hasText: seeded[0].title }).click();
    await expect(page).toHaveURL(new RegExp(`/post/${seeded[0].id}/`));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(seeded[0].title);
  } finally {
    await deleteAll(page.request, seeded);
  }
});
