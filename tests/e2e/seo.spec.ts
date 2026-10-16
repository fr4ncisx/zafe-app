import { expect, test } from "@playwright/test";

import { PHOTO_FIXTURE, seedListing, uniqueTitle } from "./helpers/listing";

/**
 * Most visitors arrive from a shared link in a chat app, so the preview a link
 * produces is part of the product, not decoration. These tests check the tags a
 * crawler and a messaging app actually read.
 */
test.describe("sharing and indexing", () => {
  test("the home page describes itself for a link preview", async ({ page, request }) => {
    await page.goto("/");

    // The canonical url of the home page is the origin, with no trailing slash.
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      /^https?:\/\/[^/]+\/?$/,
    );
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
      "content",
      /Cosas perdidas en Santa Fe/,
    );
    await expect(page.locator('meta[property="og:type"]')).toHaveAttribute(
      "content",
      "website",
    );
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      "content",
      /opengraph-image/,
    );
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
      "content",
      "summary_large_image",
    );

    // The generated image is a real png.
    const image = await request.get("/opengraph-image");

    expect(image.status()).toBe(200);
    expect(image.headers()["content-type"]).toContain("image/png");
    expect((await image.body()).byteLength).toBeGreaterThan(5_000);
  });

  test("a notice has its own title, description and image", async ({ page, request }) => {
    const listing = await seedListing(page, {
      title: uniqueTitle("Parlante azul"),
      description: "Parlante Bluetooth con una mueca en el costado.",
      photo: PHOTO_FIXTURE,
    });

    try {
      await page.goto(listing.path);

      // The layout appends the site name, which is what a reader sees in a tab.
      await expect(page).toHaveTitle(new RegExp(`^Zafé \\| ${listing.title}$`));
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        "href",
        new RegExp(`${listing.path.replace(/\//g, "\\/")}$`),
      );

      const description = await page
        .locator('meta[name="description"]')
        .getAttribute("content");

      expect(description).toContain("Parlante");
      expect((description ?? "").length).toBeLessThanOrEqual(160);

      const ogImage = await page
        .locator('meta[property="og:image"]')
        .getAttribute("content");

      expect(ogImage).toMatch(/opengraph-image/);

      const image = await request.get(new URL(ogImage ?? "", page.url()).pathname);

      expect(image.status()).toBe(200);
      expect(image.headers()["content-type"]).toContain("image/png");
    } finally {
      await page.request.delete(`/api/posts/${listing.id}`, {
        headers: { "x-delete-token": listing.token },
      });
    }
  });

  test("robots keeps crawlers out of the machine surface", async ({ page }) => {
    const response = await page.request.get("/robots.txt");

    expect(response.status()).toBe(200);

    const body = await response.text();

    expect(body).toContain("User-Agent: *");
    expect(body).toContain("Disallow: /api/");
    expect(body).toContain("Disallow: /admin/");
    expect(body).toContain("Sitemap:");
  });

  test("the sitemap lists the static pages and the notices", async ({ page }) => {
    const listing = await seedListing(page, {
      title: uniqueTitle("Silla de madera"),
    });

    try {
      const response = await page.request.get("/sitemap.xml");

      expect(response.status()).toBe(200);

      const body = await response.text();

      expect(body).toContain("<loc>");
      expect(body).toMatch(/\?type=FOUND<\/loc>/);
      expect(body).toMatch(/\/publish<\/loc>/);
      expect(body).toContain(listing.id);

      // The lost tab is the landing route now. Listing the url it moved from
      // would be asking a crawler to spend a request on a redirect.
      expect(body).not.toContain("/posts/lost");

      // The url in the sitemap is canonical, so no redirect is needed to reach it.
      const entry = new RegExp(`<loc>([^<]*/post/${listing.id}/[^<]*)</loc>`).exec(body);
      const url = entry?.[1] ?? "";

      expect(url.endsWith(listing.path)).toBe(true);

      const direct = await page.request.get(new URL(url).pathname, { maxRedirects: 0 });

      expect(direct.status()).toBe(200);
    } finally {
      await page.request.delete(`/api/posts/${listing.id}`, {
        headers: { "x-delete-token": listing.token },
      });
    }
  });

  test("a resolved notice leaves the sitemap but stays readable", async ({ page }) => {
    const listing = await seedListing(page, {
      title: uniqueTitle("Silla plegable"),
    });

    try {
      await page.request.patch(`/api/posts/${listing.id}/resolved`, {
        headers: { "x-delete-token": listing.token },
      });

      const sitemap = await (await page.request.get("/sitemap.xml")).text();

      expect(sitemap).not.toContain(listing.id);

      const direct = await page.request.get(listing.path);

      expect(direct.status()).toBe(200);
    } finally {
      await page.request.delete(`/api/posts/${listing.id}`, {
        headers: { "x-delete-token": listing.token },
      });
    }
  });

  test("the security headers are sent on every page", async ({ page }) => {
    const response = await page.request.get("/");
    const headers = response.headers();

    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["referrer-policy"]).toBeDefined();
    expect(headers["x-frame-options"] ?? headers["content-security-policy"]).toBeDefined();
    expect(headers["content-security-policy"]).toContain("default-src");
  });
});
