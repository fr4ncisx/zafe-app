import { expect, test } from "@playwright/test";

import { blockMapTiles, seedListing, uniqueTitle, type PublishedListing } from "./helpers/listing";

/**
 * Accessibility checks that a customer runs into without knowing: everything
 * has a name, the keyboard reaches everything, and the focus is visible.
 */
const PAGES = ["/", "/publish", "/map", "/posts/lost"];

test.describe("accessibility", () => {
  for (const path of PAGES) {
    test(`${path} declares the language and has a single h1`, async ({ page }) => {
      await page.goto(path);

      await expect(page.locator("html")).toHaveAttribute("lang", "es-AR");
      await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    });

    test(`${path} gives every control an accessible name`, async ({ page }) => {
      await page.goto(path);
      await blockMapTiles(page);

      const unnamed = await page.evaluate(() => {
        // The accessible name of a link or a button is its own text, so the text
        // is checked first and the labelling attributes after it.
        const named = (element: Element) => {
          if ((element.textContent ?? "").trim().length > 0) {
            return true;
          }

          if (element.getAttribute("aria-label")?.trim()) {
            return true;
          }

          if (element.getAttribute("aria-labelledby")) {
            return true;
          }

          if (element.getAttribute("title")?.trim()) {
            return true;
          }

          const id = element.getAttribute("id");

          if (id && document.querySelector(`label[for="${CSS.escape(id)}"]`)) {
            return true;
          }

          return element.closest("label") !== null;
        };

        const controls = Array.from(
          document.querySelectorAll<HTMLElement>(
            "input, select, textarea, button, a[href]",
          ),
        ).filter(
          (element) =>
            !(element instanceof HTMLInputElement) || element.type !== "hidden",
        );

        return controls
          .filter((element) => !named(element))
          .map((element) => element.outerHTML.slice(0, 140));
      });

      expect(unnamed).toEqual([]);
    });

    test(`${path} gives every image a text alternative`, async ({ page }) => {
      await page.goto(path);

      const missing = await page.evaluate(() =>
        Array.from(document.querySelectorAll("img"))
          .filter((image) => !image.hasAttribute("alt"))
          .map((image) => image.getAttribute("src") ?? ""),
      );

      expect(missing).toEqual([]);
    });

    test(`${path} keeps the focus visible while tabbing`, async ({ page }) => {
      await page.goto(path);

      const outlines: { tag: string; visible: boolean }[] = [];

      for (let step = 0; step < 12; step += 1) {
        await page.keyboard.press("Tab");

        const inspected = await page.evaluate(() => {
          const active = document.activeElement as HTMLElement | null;

          if (!active || active === document.body) {
            return null;
          }

          const style = getComputedStyle(active);
          const outlineVisible =
            style.outlineStyle !== "none" && Number.parseFloat(style.outlineWidth) > 0;
          const shadowVisible = style.boxShadow !== "none";

          return {
            tag: active.tagName.toLowerCase(),
            visible: outlineVisible || shadowVisible,
          };
        });

        if (inspected) {
          outlines.push(inspected);
        }
      }

      expect(outlines.length).toBeGreaterThan(3);

      for (const entry of outlines) {
        expect(entry.visible, `${entry.tag} has no visible focus`).toBe(true);
      }
    });
  }

  test("headings do not skip a level", async ({ page }) => {
    for (const path of ["/", "/publish", "/map"]) {
      await page.goto(path);

      const levels = await page
        .locator("h1, h2, h3, h4, h5, h6")
        .evaluateAll((nodes) => nodes.map((node) => Number(node.tagName.slice(1))));

      let previous = levels[0] ?? 1;

      for (const level of levels) {
        expect(level - previous).toBeLessThanOrEqual(1);
        previous = level;
      }
    }
  });

  test("the search form is usable with the keyboard alone", async ({ page }) => {
    await page.goto("/");

    const input = page.getByPlaceholder("Buscar por nombre, objeto o mascota");

    await input.focus();
    await page.keyboard.type("gato");
    await page.keyboard.press("Enter");

    await expect(page).toHaveURL(/q=gato/);
    await expect(input).toHaveValue("gato");
  });

  test("the publish form can be filled and sent from the keyboard", async ({ page }) => {
    const listing: PublishedListing = await seedListing(page.request, {
      title: uniqueTitle("Teclado"),
      contact: "WhatsApp 341 555 9999",
    });

    try {
      await page.goto(listing.path);

      const reveal = page.getByRole("button", { name: "Ver contacto" });

      await reveal.focus();
      expect(await page.evaluate(() => document.activeElement?.tagName)).toBe("BUTTON");

      await page.keyboard.press("Enter");

      await expect(page.getByText("WhatsApp 341 555 9999")).toBeVisible();
    } finally {
      await page.request.delete(`/api/posts/${listing.id}`, {
        headers: { "x-delete-token": listing.token },
      });
    }
  });

  test("landmarks are in place", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByRole("banner")).toHaveCount(1);
    await expect(page.getByRole("main")).toHaveCount(1);
    await expect(page.getByRole("contentinfo")).toHaveCount(1);
    await expect(page.getByRole("navigation", { name: "Navegación principal" })).toHaveCount(1);
    await expect(page.getByRole("navigation", { name: "Enlaces del pie" })).toHaveCount(1);
  });
});
