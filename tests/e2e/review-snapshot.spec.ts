import os from "node:os";
import path from "node:path";
import { expect, test } from "@playwright/test";

test.describe("visual review", () => {
  test("captures the ready home page and both header states", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto("/");

    const main = page.getByRole("main");
    const header = page.getByRole("banner");

    await expect(main).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(header).toHaveAttribute("data-compact", "false");

    const tmp = os.tmpdir();
    await page.screenshot({ path: path.join(tmp, "zafe-feed-mobile.png"), fullPage: true });
    await header.screenshot({ path: path.join(tmp, "zafe-header-tall-mobile.png") });

    await page.evaluate(() => window.scrollTo(0, 150));
    await expect(header).toHaveAttribute("data-compact", "true");
    await header.screenshot({ path: path.join(tmp, "zafe-header-compact-mobile.png") });
  });
});
