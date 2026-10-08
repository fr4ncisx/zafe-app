import os from "node:os";
import path from "node:path";
import { test } from "@playwright/test";

test.describe("visual review", () => {
  test("captures visual review snapshots", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto("/");
    await page.waitForLoadState("domcontentloaded");
    await page.waitForTimeout(600);
    const tmp = os.tmpdir();
    await page.screenshot({ path: path.join(tmp, "zafe-feed-mobile.png"), fullPage: true });

    const header = page.locator("header");
    if ((await header.count()) > 0) {
      await header.screenshot({ path: path.join(tmp, "zafe-header-tall-mobile.png") });
      await page.evaluate(() => window.scrollTo(0, 150));
      await page.waitForTimeout(400);
      await header.screenshot({ path: path.join(tmp, "zafe-header-compact-mobile.png") });
    }
  });
});
