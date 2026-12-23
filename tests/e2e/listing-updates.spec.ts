import { expect, test } from "@playwright/test";

import { deleteListing, seedListing, uniqueTitle } from "./helpers/listing";

test("the live feed reflects a notice being created and resolved", async ({ page }) => {
  const title = uniqueTitle("Aviso en vivo");
  let listing: Awaited<ReturnType<typeof seedListing>> | null = null;

  try {
    const streamResponse = page.waitForResponse((response) => {
      const url = new URL(response.url());

      return url.pathname === "/api/stream" && url.searchParams.get("type") === "LOST";
    });

    await page.goto(`/?q=${encodeURIComponent(title)}`);
    expect((await streamResponse).status()).toBe(200);
    await expect(page.getByText("Todavía no hay avisos que coincidan")).toBeVisible();

    listing = await seedListing(page, { title, type: "LOST" });

    const card = page.getByRole("article").filter({ hasText: title });

    await expect(card).toBeVisible({ timeout: 20_000 });

    const resolved = await page.request.patch(`/api/posts/${listing.id}/resolved`, {
      headers: { "x-delete-token": listing.token },
      data: { reason: "RECOVERED" },
    });

    expect(resolved.status()).toBe(200);
    await expect(card).toHaveCount(0, { timeout: 20_000 });
    await expect(page.getByText("Todavía no hay avisos que coincidan")).toBeVisible();
  } finally {
    if (listing) {
      await deleteListing(page.request, listing);
    }
  }
});

test("an open map removes a notice closed in another tab", async ({ page, context }) => {
  const listing = await seedListing(page, { title: uniqueTitle("Mapa en vivo") });
  const editor = await context.newPage();
  try {
    await page.goto("/map");
    const marker = page.getByTitle(listing.title, { exact: true });
    const cluster = page.locator(".leaflet-marker-icon").filter({ has: page.locator(".zafe-map-cluster") }).first();
    let clustered = false;
    await expect(page.locator(".leaflet-marker-icon").first()).toBeVisible();
    if (!(await marker.count())) {
      await expect(cluster).toBeVisible();
      await cluster.click();
      await cluster.click();
      clustered = true;
      await expect(page.getByRole("link").filter({ hasText: listing.title })).toBeVisible();
    } else {
      await expect(marker.first()).toBeVisible();
    }
    await editor.goto("/my-listings");
    const result = await editor.request.patch(`/api/posts/${listing.id}/resolved`, {
      data: { reason: "RECOVERED" },
    });
    expect(result.ok()).toBe(true);
    if (clustered) {
      await expect(page.getByRole("link").filter({ hasText: listing.title })).toHaveCount(0);
    } else {
      await expect(marker).toHaveCount(0);
    }
  } finally {
    await editor.close();
    await deleteListing(page.request, listing);
  }
});
