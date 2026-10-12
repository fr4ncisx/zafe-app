import { expect, test } from "@playwright/test";

import {
  deleteAll,
  publishListing,
  resultCount,
  seedListing,
  uniqueTag,
  uniqueTitle,
} from "./helpers/listing";

/**
 * The home page is the first thing an ordinary visitor sees. Every control on it
 * is exercised here: header, navigation, search, filters, cards and footer.
 */
test.describe("home", () => {
  test("has one h1, the brand and the navigation", async ({ page }) => {
    await page.goto("/");

    await expect(page).toHaveTitle(/Cosas perdidas en Santa Fe/);
    await expect(
      page.getByRole("heading", { level: 1, name: "Cosas perdidas en Santa Fe" }),
    ).toBeVisible();

    const nav = page.getByRole("navigation", { name: "Tipo de aviso" });

    await expect(nav.getByRole("link", { name: "Perdidos" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Encontrados" })).toBeVisible();

    // The map is a link beside the tabs and not a third tab, because it is a
    // different kind of page rather than a third view of this list.
    await expect(page.getByRole("link", { name: "Ver en el mapa" })).toBeVisible();

    // The header action joins the brand when the header condenses.
    const publish = page.getByRole("banner").getByRole("link", { name: "Publicar" });
    await expect(publish).not.toBeVisible();
    await page.evaluate(() => window.scrollTo(0, 400));
    await expect(page.getByRole("banner")).toHaveAttribute("data-compact", "true");
    await expect(publish).toBeVisible();

    // The wordmark goes home too.
    await page.getByRole("link", { name: "Zafé" }).first().click();
    await expect(page).toHaveURL(/\/$/);
  });

  test("the header carries the brand only and condenses on scroll", async ({ page }) => {
    await page.goto("/");

    const header = page.locator("header");

    // Tall at the top of the page.
    await expect(header).toHaveAttribute("data-compact", "false");

    const tall = (await header.boundingBox())?.height ?? 0;

    await page.evaluate(() => window.scrollTo(0, 400));
    await expect(header).toHaveAttribute("data-compact", "true");

    // Shorter once the page moved, and still carrying the mark.
    await expect
      .poll(async () => (await header.boundingBox())?.height ?? 0)
      .toBeLessThan(tall);
    const short = (await header.boundingBox())?.height ?? 0;

    expect(short).toBeLessThan(tall);
    await expect(header.getByRole("link", { name: "Zafé" })).toBeVisible();

    // Back to the top and it returns to its full height.
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(header).toHaveAttribute("data-compact", "false");
  });

  test("the header does not flip states around its threshold", async ({ page }) => {
    await page.goto("/");

    const header = page.locator("header");

    await page.evaluate(() => window.scrollTo(0, 400));
    await expect(header).toHaveAttribute("data-compact", "true");

    // Inside the band the header stays condensed. Condensing changes the height
    // of the document, the browser compensates the scroll position, and a single
    // threshold would send the header back and forth forever.
    await page.evaluate(() => window.scrollTo(0, 30));
    await page.waitForTimeout(200);
    await expect(header).toHaveAttribute("data-compact", "true");

    await page.evaluate(() => window.scrollTo(0, 5));
    await expect(header).toHaveAttribute("data-compact", "false");
  });

  test("the tabs move between the two lists and the map is a link", async ({ page }) => {
    await page.goto("/");

    const nav = page.getByRole("navigation", { name: "Tipo de aviso" });

    // Two tabs, not three: there is no "Inicio", because the landing route is the
    // lost tab and a third would be a state between the two. The map is not a tab
    // and the publish action is not either, so neither is in here.
    await expect(nav.locator("ul > li > a")).toHaveCount(2);

    await expect(nav.getByRole("link", { name: "Perdidos" })).toHaveAttribute(
      "aria-current",
      "page",
    );

    await nav.getByRole("link", { name: "Encontrados" }).click();
    await expect(page).toHaveURL(/\/\?type=FOUND$/);
    await expect(nav.getByRole("link", { name: "Encontrados" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(nav.getByRole("link", { name: "Perdidos" })).not.toHaveAttribute(
      "aria-current",
      "page",
    );

    await page.getByRole("link", { name: "Ver en el mapa" }).click();
    await expect(page).toHaveURL(/\/map$/);
  });

  test("the privacy notice is reachable from the footer", async ({ page }) => {
    await page.goto("/");

    await page
      .getByRole("contentinfo")
      .getByRole("link", { name: "Privacidad" })
      .click();

    await expect(page).toHaveURL(/\/privacy$/);
    await expect(page.getByRole("heading", { level: 1, name: "Privacidad" })).toBeVisible();
  });

  test("navigates to the publish form and back through the brand", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => window.scrollTo(0, 400));
    await expect(page.getByRole("banner")).toHaveAttribute("data-compact", "true");

    await page
      .getByRole("banner")
      .getByRole("link", { name: "Publicar" })
      .click();

    await expect(page).toHaveURL(/\/publish$/);
    await expect(page.getByRole("heading", { name: "¿Qué querés publicar?" })).toBeVisible();

    await page.getByRole("banner").getByRole("link", { name: "Zafé" }).click();
    await expect(page).toHaveURL(/\/$/);

    const footer = page.getByRole("contentinfo");
    await footer.getByRole("link", { name: "Publicar" }).click();
    await expect(page).toHaveURL(/\/publish$/);
  });

  test("search box filters the list by text", async ({ page }) => {
    await page.goto("/");

    const search = page.getByRole("search");
    const input = search.getByPlaceholder("Buscar por nombre, objeto o mascota");

    await input.fill("zzzz-no-existe-nada");
    await search.getByRole("button", { name: "Buscar" }).click();

    await expect(page).toHaveURL(/q=zzzz-no-existe-nada/);
    await expect(page.getByText("Todavía no hay avisos que coincidan")).toBeVisible();
    await expect(resultCount(page)).toHaveText("0 avisos");
  });

  test("the two tabs are the navigation, and the landing one is the lost tab", async ({
    page,
  }) => {
    await page.goto("/");

    const tabs = page.getByRole("navigation", { name: "Tipo de aviso" });

    await expect(tabs.getByRole("link", { name: /Perdidos/ })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(tabs.getByRole("link", { name: /Encontrados/ })).not.toHaveAttribute(
      "aria-current",
      "page",
    );

    // The landing route shows lost avisos and says so.
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Cosas perdidas en Santa Fe",
    );

    await tabs.getByRole("link", { name: /Encontrados/ }).click();

    await expect(page).toHaveURL(/\/\?type=FOUND$/);
    await expect(
      page.getByRole("navigation", { name: "Tipo de aviso" }).getByRole("link", {
        name: /Encontrados/,
      }),
    ).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Cosas encontradas en Santa Fe",
    );
  });

  test("the old lost url moves to the landing one, permanently", async ({ page }) => {
    // Asked without following the redirect. `page.goto` reports the status of the
    // last response, which is the 200 at the end of the hop, so the status code
    // that matters has to be read from a request that stops there.
    const moved = await page.request.get("/posts/lost", { maxRedirects: 0 });

    // 308, not 307: a temporary redirect tells a browser or a crawler the move
    // might be undone, so it keeps asking.
    expect(moved.status()).toBe(308);
    expect(moved.headers()["location"]).toBe("/");

    // And a browser ends up on the landing route.
    await page.goto("/posts/lost");
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Cosas perdidas en Santa Fe",
    );
  });

  test("the ordering chips change the order and say which one is on", async ({
    page,
  }) => {
    await page.goto("/");

    await page.locator("summary").click();

    const order = page.getByRole("navigation", { name: "Orden" });

    // The default is the short one: no parameter in the url.
    await expect(page).not.toHaveURL(/order=/);
    await expect(order.getByRole("link", { name: "Más recientes" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    await order.getByRole("link", { name: "Más antiguos" }).click();

    await expect(page).toHaveURL(/order=oldest/);
    await expect(order.getByRole("link", { name: "Más antiguos" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(order.getByRole("link", { name: "Más recientes" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );

    // And the choice survives a reload, because it is in the url.
    await page.reload();
    await page.locator("summary").click();
    await expect(
      page.getByRole("navigation", { name: "Orden" }).getByRole("link", {
        name: "Más antiguos",
      }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  test("tags appear as chips once two notices carry them, and they filter", async ({
    page,
    request,
  }) => {
    // A tag only shows up as a chip at the second occurrence, so both notices are
    // published through the interface a visitor uses. One at a time: two
    // concurrent publishes on one page abort each other's navigation.
    //
    const tag = uniqueTag();
    const published: Awaited<ReturnType<typeof publishListing>>[] = [];

    try {
      published.push(
        await publishListing(page, {
          title: uniqueTitle("Bicicleta roja"),
          description: `Una bicicleta roja con ${tag}.`,
        }),
      );

      await page.goto("/");
      await page.locator("summary").click();
      await expect(
        page.getByRole("link", { name: new RegExp(`^${tag}`) }),
      ).toHaveCount(0);

      published.push(
        await publishListing(page, {
          title: uniqueTitle("Bicicleta azul"),
          description: `Una bicicleta azul con ${tag}.`,
        }),
      );

      await page.goto("/");

      await page.locator("summary").click();

      const chip = page.getByRole("link", { name: new RegExp(`^${tag}`) });

      await expect(chip).toBeVisible();

      await chip.click();

      await expect(page).toHaveURL(new RegExp(`tags=${tag}`));
      await expect(chip).toHaveAttribute("aria-pressed", "true");

      // Both notices match, and the filter survives the reload.
      await expect(
        page.getByRole("heading", { level: 2, name: /Bicicleta/ }),
      ).toHaveCount(2);

      await page.reload();
      await page.locator("summary").click();
      await expect(
        page.getByRole("link", { name: new RegExp(`^${tag}`) }),
      ).toHaveAttribute("aria-pressed", "true");

      // Clicking it again takes the filter off.
      await page.getByRole("link", { name: new RegExp(`^${tag}`) }).click();
      await expect(page).not.toHaveURL(new RegExp(`tags=${tag}`));
    } finally {
      await deleteAll(request, published);
    }
  });

  test("the reset link clears the search", async ({ page }) => {
    await page.goto("/?q=algo-que-no-existe");

    await page.getByRole("link", { name: "Volver a ver todos los avisos" }).click();

    await expect(page).toHaveURL(/\/$/);
    await expect(
      page.getByPlaceholder("Buscar por nombre, objeto o mascota"),
    ).toHaveValue("");
  });

  test("the map link reaches the phase three page", async ({ page }) => {
    await page.goto("/");

    await page.getByRole("link", { name: "Ver en el mapa" }).click();

    await expect(page).toHaveURL(/\/map$/);
    await expect(page.getByRole("heading", { name: "Mapa de avisos" })).toBeVisible();

    // The stub is not for search engines.
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      /noindex/,
    );

    await page.getByRole("link", { name: "Volver al inicio" }).click();
    await expect(page).toHaveURL(/\/$/);
  });

  test("the count of results updates with the filters", async ({ page }) => {
    const listing = await seedListing(page, {
      title: uniqueTitle("Conteo filtrado"),
    });

    try {
      await page.goto(`/?q=${encodeURIComponent(listing.title)}`);
      await expect(resultCount(page)).toHaveText("1 aviso");
      await expect(page.getByRole("article").filter({ hasText: listing.title })).toHaveCount(1);

      await page.goto("/?q=zzz-nada");
      await expect(resultCount(page)).toHaveText("0 avisos");
    } finally {
      await deleteAll(page.request, [listing]);
    }
  });
});
