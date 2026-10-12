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
