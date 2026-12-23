import { expect, test, type Locator, type Page } from "@playwright/test";

import { requireSession } from "./helpers/auth";
import {
  blockMapTiles,
  deleteListing,
  privateTokenFromSetCookie,
  readPrivateToken,
  uniqueTitle,
  stubGeocoder,
} from "./helpers/listing";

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
        function textAlternative(element: Element): string {
          if (element.getAttribute("aria-hidden") === "true" || element.hasAttribute("hidden")) {
            return "";
          }

          if (element instanceof HTMLImageElement) {
            return element.alt;
          }

          if (element instanceof SVGElement) {
            const title = element.querySelector(":scope > title");
            if (title) return title.textContent ?? "";
          }

          return Array.from(element.childNodes)
            .map((node) => {
              if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? "";
              return node instanceof Element ? textAlternative(node) : "";
            })
            .join(" ");
        }

        function hasAccessibleName(element: HTMLElement): boolean {
          const labelledBy = element.getAttribute("aria-labelledby")?.trim();
          if (labelledBy) {
            const references = labelledBy.split(/\s+/).map((id) => document.getElementById(id));

            return (
              references.every((reference) => reference !== null) &&
              references.map((reference) => textAlternative(reference!)).join(" ").trim().length > 0
            );
          }

          if (element.getAttribute("aria-label")?.trim()) return true;

          if (element instanceof HTMLInputElement) {
            if (["button", "submit", "reset"].includes(element.type) && element.value.trim()) {
              return true;
            }

            if (Array.from(element.labels ?? []).some((label) => textAlternative(label).trim())) {
              return true;
            }
          }

          if ((element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement) &&
              Array.from(element.labels ?? []).some((label) => textAlternative(label).trim())) {
            return true;
          }

          if (textAlternative(element).trim()) return true;

          return Boolean(element.getAttribute("title")?.trim());
        }

        const controls = Array.from(
          document.querySelectorAll<HTMLElement>(
            "button, a[href], input:not([type='hidden']), select, textarea, summary, " +
              "[role='button'], [role='link'], [role='checkbox'], [role='radio'], " +
              "[role='switch'], [role='combobox'], [role='tab']",
          ),
        );

        return controls
          .filter((element) => !hasAccessibleName(element))
          .map((element) => element.outerHTML.slice(0, 140));
      });

      expect(unnamed).toEqual([]);
    });

    test(`${path} gives every image a text alternative`, async ({ page }) => {
      await page.goto(path);

      const invalid = await page.evaluate(() =>
        Array.from(document.querySelectorAll("img"))
          .filter((image) => {
            if (!image.hasAttribute("alt")) return true;

            const alt = image.getAttribute("alt") ?? "";

            return alt.length > 0 && alt.trim().length === 0;
          })
          .map((image) => image.getAttribute("src") ?? ""),
      );

      expect(invalid).toEqual([]);
    });

    test(`${path} keeps the focus visible while tabbing`, async ({ page }) => {
      await page.goto(path);

      const focusStates: { tag: string; name: string; visible: boolean }[] = [];

      for (let step = 0; step < 24; step += 1) {
        await page.keyboard.press("Tab");

        const inspected = await page.evaluate(() => {
          const active = document.activeElement as HTMLElement | null;

          if (!active || active === document.body) {
            return null;
          }

          const indicatorTarget =
            active instanceof HTMLInputElement && active.type === "radio"
              ? active.labels?.[0] ?? active
              : active;
          const style = getComputedStyle(indicatorTarget);
          const box = indicatorTarget.getBoundingClientRect();
          const hasVisibleColor = (value: string) => {
            const colors = value.match(/rgba?\([^)]*\)|transparent/gi) ?? [];

            return colors.some((color) => {
              if (color.toLowerCase() === "transparent") return false;

              const channels = color.slice(color.indexOf("(") + 1, -1);
              const alpha = channels.includes("/")
                ? channels.split("/").at(-1)?.trim()
                : color.toLowerCase().startsWith("rgba")
                  ? channels.split(",").at(-1)?.trim()
                  : undefined;

              return alpha === undefined || Number(alpha) > 0;
            });
          };
          const outlineVisible =
            style.outlineStyle !== "none" &&
            Number.parseFloat(style.outlineWidth) >= 2 &&
            hasVisibleColor(style.outlineColor);
          const shadowVisible =
            style.boxShadow !== "none" && hasVisibleColor(style.boxShadow);
          const visible =
            indicatorTarget.getClientRects().length > 0 &&
            style.visibility !== "hidden" &&
            Number.parseFloat(style.opacity) > 0 &&
            box.width > 1 &&
            box.height > 1;

          return {
            tag: active.tagName.toLowerCase(),
            name:
              active.getAttribute("aria-label") ||
              active.innerText?.trim() ||
              (active instanceof HTMLInputElement ? active.labels?.[0]?.innerText?.trim() : "") ||
              "sin nombre visible",
            visible: visible && (outlineVisible || shadowVisible),
          };
        });

        if (inspected) {
          focusStates.push(inspected);
        }
      }

      expect(focusStates.length).toBeGreaterThan(3);

      for (const entry of focusStates) {
        expect(entry.visible, `${entry.tag} (${entry.name}) has no visible focus indicator`).toBe(true);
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

    const input = page.getByPlaceholder("Buscar objeto, mascota o zona");

    await tabUntilFocused(page, input, "campo de búsqueda");
    await page.keyboard.type("gato");
    await page.keyboard.press("Enter");

    await expect(page).toHaveURL(/q=gato/);
    await expect(input).toHaveValue("gato");
  });

  test("the publish form can be completed and submitted using only the keyboard", async ({ page }) => {
    await requireSession(page);
    await page.goto("/publish");
    await blockMapTiles(page);

    await stubGeocoder(page);
    const title = uniqueTitle("Teclado");
    let listingId: string | undefined;
    let token: string | undefined;

    try {
      const lost = page.getByRole("radio", { name: /Lo perdí/ });
      await tabUntilFocused(page, lost, "opción Lo perdí");
      await page.keyboard.press("Space");
      await expect(lost).toBeChecked();

      const titleField = page.getByLabel("Título del aviso");
      await tabUntilFocused(page, titleField, "título del aviso");
      await page.keyboard.type(title);

      const descriptionField = page.getByLabel("Descripción y detalles");
      await tabUntilFocused(page, descriptionField, "descripción del aviso");
      await page.keyboard.type("Mochila azul perdida cerca de la plaza, con una etiqueta roja.");

      const continueToLocation = page.getByRole("button", { name: "Continuar a Ubicación" });
      await tabUntilFocused(page, continueToLocation, "continuar a ubicación");
      await page.keyboard.press("Enter");
      await expect(page.getByRole("heading", { name: "¿Dónde ocurrió?" })).toBeVisible();

      const locationField = page.getByRole("combobox", { name: "Ubicación (texto)" });
      await tabUntilFocused(page, locationField, "ubicación del aviso");
      await page.keyboard.type("Plaza San Martín, Santa Fe");
      await expect(page.getByRole("option", { name: "San Martin 1450, Santa Fe" })).toBeVisible();
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("Enter");
      await expect(locationField).toHaveValue("San Martin 1450, Santa Fe");

      const continueToContact = page.getByRole("button", { name: "Continuar a Contacto" });
      await tabUntilFocused(page, continueToContact, "continuar a contacto");
      await page.keyboard.press("Enter");
      await expect(page.getByRole("heading", { name: "Foto y cómo contactarte" })).toBeVisible();

      const contactField = page.getByLabel("WhatsApp");
      await tabUntilFocused(page, contactField, "número de WhatsApp");
      await page.keyboard.type("3415559999");

      const submit = page.getByRole("button", { name: "Publicar aviso" });
      await tabUntilFocused(page, submit, "publicar aviso");
      const responsePromise = page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname === "/api/posts" &&
          response.request().method() === "POST",
      );
      await page.keyboard.press("Enter");
      const response = await responsePromise;
      const responseBody = await response.text();
      expect(response.status(), responseBody).toBe(201);
      listingId = (JSON.parse(responseBody) as { id: string }).id;
      token = privateTokenFromSetCookie((await response.allHeaders())["set-cookie"]) || undefined;
      expect(token, "the create response should include the private delete token").toBeTruthy();

      await page.waitForURL("**/published?created=1");
      expect(await readPrivateToken(page)).toBe(token);
      await expect(page.getByRole("textbox", { name: "Enlace privado", exact: true })).toBeVisible();
    } finally {
      if (listingId) {
        token ??= await readPrivateToken(page).catch(() => undefined);

        if (token) {
          await deleteListing(page.request, { id: listingId, token });
        } else {
          throw new Error(`Could not clean up published notice ${listingId}: private token is unavailable.`);
        }
      }
    }
  });

  test("landmarks are in place", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByRole("banner")).toHaveCount(1);
    await expect(page.getByRole("main")).toHaveCount(1);
    await expect(page.getByRole("contentinfo")).toHaveCount(1);
    await expect(page.getByRole("navigation", { name: "Tipo de aviso" })).toHaveCount(1);
    await expect(page.getByRole("navigation", { name: "Enlaces del pie" })).toHaveCount(1);
  });
});

async function tabUntilFocused(page: Page, target: Locator, description: string): Promise<void> {
  for (let step = 0; step < 64; step += 1) {
    await page.keyboard.press("Tab");

    if (await target.evaluate((element) => element === document.activeElement)) {
      return;
    }
  }

  throw new Error(`No se pudo llegar con Tab a ${description}.`);
}
