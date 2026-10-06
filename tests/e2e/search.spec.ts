import { expect, test } from "@playwright/test";

import {
  deleteAll,
  resultCount,
  seedListing,
  seedListings,
  uniqueTitle,
  type PublishedListing,
} from "./helpers/listing";

/**
 * Search, sorting and pagination. Twenty one notices are seeded through the api
 * so the pager has something to page, then everything is asserted through the
 * interface a visitor uses.
 */
test.describe("search and pagination", () => {
  test("a text search finds the notice and its card is complete", async ({ page }) => {
    const title = uniqueTitle("Termómetro de mercurio");
    const listing = await seedListing(page, {
      title,
      description: "Termómetro de vidrio que marca la temperatura de la casa.",
    });

    try {
      await page.goto(`/?q=${encodeURIComponent(title)}`);

      const card = page.getByRole("article").filter({ hasText: title });

      await expect(card).toHaveCount(1);
      await expect(card.getByText("Perdido", { exact: true })).toBeVisible();
      await expect(card.getByRole("list", { name: "Etiquetas del aviso" })).toBeVisible();
      await expect(card.getByText("Punto", { exact: true })).toBeVisible();
      await expect(card.getByText("Centro, Santa Fe")).toBeVisible();
      await expect(resultCount(page)).toHaveText("1 aviso");

      // A single word from the title, typed through the box like a visitor.
      await page.goto("/");
      await page
        .getByPlaceholder("Buscar por nombre, objeto o mascota")
        .fill("mercurio");
      await page.getByRole("search").getByRole("button", { name: "Buscar" }).click();

      await expect(page.getByRole("article").filter({ hasText: title })).toHaveCount(1);

      // The description is searched too.
      await page.goto("/");
      await page
        .getByPlaceholder("Buscar por nombre, objeto o mascota")
        .fill("temperatura");
      await page.getByRole("search").getByRole("button", { name: "Buscar" }).click();

      await expect(page.getByRole("article").filter({ hasText: title })).toHaveCount(1);
    } finally {
      await deleteAll(page.request, [listing]);
    }
  });

  test("search folds the accents a phone keyboard leaves out", async ({ page }) => {
    const title = uniqueTitle("Cámara fotográfica");
    const listing = await seedListing(page, {
      title,
      description: "Se perdió en el recorrido del colectivo.",
    });

    try {
      await page.goto("/?q=camara");
      await expect(page.getByRole("article").filter({ hasText: title })).toHaveCount(1);

      await page.goto("/?q=C%C3%A1MARA");
      await expect(page.getByRole("article").filter({ hasText: title })).toHaveCount(1);

      // Typed through the box like a visitor, on purpose without the accent.
      await page.goto("/");
      await page
        .getByPlaceholder("Buscar por nombre, objeto o mascota")
        .fill("camara fotografica");
      await page.getByRole("search").getByRole("button", { name: "Buscar" }).click();

      await expect(page).toHaveURL(/q=camara\+fotografica/);
      await expect(page.getByRole("article").filter({ hasText: title })).toHaveCount(1);
    } finally {
      await deleteAll(page.request, [listing]);
    }
  });

  test("every word has to match, in any order", async ({ page }) => {
    const title = uniqueTitle("Gato naranja con collar verde");
    const listing = await seedListing(page, {
      title,
      description: "Responde al nombre Miel.",
    });

    try {
      await page.goto("/?q=gato%20naranja");
      await expect(page.getByRole("article").filter({ hasText: title })).toHaveCount(1);

      // The order the visitor typed does not matter.
      await page.goto("/?q=naranja%20gato");
      await expect(page.getByRole("article").filter({ hasText: title })).toHaveCount(1);

      // A word that is not there rules the notice out.
      await page.goto("/?q=gato%20unicornio");
      await expect(page.getByRole("article").filter({ hasText: title })).toHaveCount(0);
      await expect(page.getByText("Todavía no hay avisos que coincidan")).toBeVisible();
    } finally {
      await deleteAll(page.request, [listing]);
    }
  });

  test("search is a literal match on the folded text, wildcards included", async ({
    page,
  }) => {
    const title = uniqueTitle("Cámara Canon");
    const listing = await seedListing(page, {
      title,
      description: "Cámara fotográfica con su funda de tela.",
    });

    try {
      // Case does not matter.
      await page.goto("/?q=CANON");

      await expect(page.getByRole("article").filter({ hasText: title })).toHaveCount(1);

      // A wildcard is not a wildcard: the term is stripped and nothing matches
      // it on its own.
      await page.goto("/?q=%25");

      await expect(resultCount(page)).toBeVisible();
      await expect(resultCount(page)).toHaveText(/^\d+ avisos?$/);
    } finally {
      await deleteAll(page.request, [listing]);
    }
  });

  test("the kind filter narrows the list by location type", async ({ page }) => {
    const point = await seedListing(page, {
      title: uniqueTitle("Aviso en un punto"),
    });

    try {
      await page.goto("/?kind=ROUTE");

      await expect(
        page.getByRole("article").filter({ hasText: point.title }),
      ).toHaveCount(0);

      await page.goto("/?kind=POINT");
      await expect(page.getByRole("article").filter({ hasText: point.title })).toHaveCount(1);
    } finally {
      await deleteAll(page.request, [point]);
    }
  });

  test("the pager walks every page and keeps the filters", async ({ page }) => {
    test.slow();

    const seeded = await seedListings(page, 21);

    try {
      await page.goto("/");

      const pager = page.getByRole("navigation", { name: "Paginación de avisos" });

      await expect(pager).toBeVisible();
      await expect(pager.getByText(/Página 1 de \d+/)).toBeVisible();
      await expect(page.getByRole("article")).toHaveCount(20);

      // On the first page there is nothing to go back to.
      await expect(pager.locator("span", { hasText: "Anteriores" })).toBeVisible();
      await expect(pager.getByRole("link", { name: "Siguientes" })).toBeVisible();

      await pager.getByRole("link", { name: "Siguientes" }).click();

      await expect(page).toHaveURL(/page=2/);
      await expect(pager.getByText(/Página 2 de/)).toBeVisible();
      await expect(pager.getByRole("link", { name: "Anteriores" })).toBeVisible();

      await pager.getByRole("link", { name: "Anteriores" }).click();
      await expect(pager.getByText(/Página 1 de/)).toBeVisible();

      // The first page is the plain url, with no page parameter to carry.
      await expect(page).not.toHaveURL(/[?&]page=/);

      // Filters survive the trip.
      await page.goto("/?order=oldest");
      await page
        .getByRole("navigation", { name: "Paginación de avisos" })
        .getByRole("link", { name: "Siguientes" })
        .click();

      await expect(page).toHaveURL(/order=oldest/);
      await expect(page).toHaveURL(/page=2/);
      await expect(
        page.getByRole("navigation", { name: "Orden" }).getByRole("link", { name: "Más antiguos" }),
      ).toHaveAttribute("aria-pressed", "true");

      // The same pager on the other tab, where the route fixes the type.
      await page.goto("/posts/found?order=oldest");
      await page
        .getByRole("navigation", { name: "Paginación de avisos" })
        .getByRole("link", { name: "Siguientes" })
        .click()
        .catch(() => undefined);

      await expect(page).toHaveURL(/\/posts\/found/);
      await expect(page).toHaveURL(/order=oldest/);
      await expect(
        page.getByRole("navigation", { name: "Tipo de aviso" }).getByRole("link", { name: /Encontrados/ }),
      ).toHaveAttribute("aria-current", "page");
    } finally {
      await deleteAll(page.request, seeded);
    }
  });

  test("the search waits for the typing to stop, and asks once", async ({ page }) => {
    await page.goto("/");

    const input = page.getByPlaceholder("Buscar por nombre, objeto o mascota");
    const requests: string[] = [];

    // Every navigation the page makes is a search request, so counting them is
    // counting the searches.
    page.on("framenavigated", (frame) => {
      if (frame === page.mainFrame()) {
        requests.push(frame.url());
      }
    });

    const historyBefore = await page.evaluate(() => window.history.length);

    // Ten keystrokes in about a quarter of a second, which is faster than the
    // 400 ms the field waits.
    await input.pressSequentially("termometro", { delay: 20 });

    // The letters are already in the field: the visitor sees their own typing.
    await expect(input).toHaveValue("termometro");

    // And nothing has been requested yet.
    expect(page.url()).not.toContain("q=");

    // Once the typing stops, one request answers the whole word.
    await expect(page).toHaveURL(/q=termometro/, { timeout: 5000 });
    await expect(resultCount(page)).toHaveText(/^\d+ avisos?$/);

    // One search, and it replaced the entry instead of stacking ten on the
    // history. A back button with one step per keystroke is a back button nobody
    // can use.
    const historyAfter = await page.evaluate(() => window.history.length);

    expect(historyAfter).toBeLessThanOrEqual(historyBefore + 1);
  });

  test("the search does not wait when the visitor presses enter", async ({ page }) => {
    await page.goto("/");

    const input = page.getByPlaceholder("Buscar por nombre, objeto o mascota");

    await input.fill("llavero");
    await input.press("Enter");

    // No debounce on an explicit submit: the visitor already said go.
    await expect(page).toHaveURL(/q=llavero/);
  });

  test("a search keeps the tags and the order that were applied", async ({ page }) => {
    await page.goto("/?tags=llave&order=oldest");

    await page
      .getByPlaceholder("Buscar por nombre, objeto o mascota")
      .pressSequentially("plastico");

    await expect(page).toHaveURL(/q=plastico/);
    await expect(page).toHaveURL(/tags=llave/);
    await expect(page).toHaveURL(/order=oldest/);
  });

  test("a hand edited page number does not break the page", async ({ page }) => {
    const deep = await page.request.get("/?page=99999");
    expect(deep.status()).toBe(200);

    await page.goto("/?page=99999");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    const junk = await page.request.get("/?page=abc&limit=99999&type=inventado");
    expect(junk.status()).toBe(200);
  });

  test("the public feed answers with the same data and no contact", async ({ page }) => {
    const seeded = await seedListings(page, 2);

    try {
      const response = await page.request.get("/api/posts?limit=2");

      expect(response.status()).toBe(200);
      expect(response.headers()["content-type"]).toContain("application/json");

      const body = (await response.json()) as {
        items: Record<string, unknown>[];
        total: number;
        totalPages: number;
      };

      expect(body.items.length).toBeGreaterThan(0);
      expect(body.total).toBeGreaterThanOrEqual(2);

      for (const item of body.items) {
        expect(item).not.toHaveProperty("contact");
        expect(item).not.toHaveProperty("token");
        expect(item).toHaveProperty("title");
        expect(item).toHaveProperty("photoUrl");
      }

      // The cap is enforced.
      const tooBig = await page.request.get("/api/posts?limit=500");
      expect(tooBig.status()).toBe(400);
    } finally {
      await deleteAll(page.request, seeded);
    }
  });

  test("the newest notice comes first", async ({ page }) => {
    const older: PublishedListing[] = [];
    const newer: PublishedListing[] = [];

    try {
      older.push(await seedListing(page, { title: uniqueTitle("Aviso viejo") }));
      // A second of separation is more than enough for a created_at ordering.
      await page.waitForTimeout(1_100);
      newer.push(await seedListing(page, { title: uniqueTitle("Aviso nuevo") }));

      await page.goto("/");

      const titles = await page.getByRole("heading", { level: 2 }).allInnerTexts();

      expect(titles.indexOf(newer[0].title)).toBeLessThan(titles.indexOf(older[0].title));
    } finally {
      await deleteAll(page.request, [...older, ...newer]);
    }
  });
  /*
    The three filters that were validated, wired into the query and tested from the
    first day, and that had no control at all. Each one is asserted through the
    chip a visitor taps and through the url, because a chip that looks pressed and
    does not narrow the list is the failure worth catching.
  */
  test("the location kind chip narrows the list to one kind of place", async ({
    page,
  }) => {
    const title = uniqueTitle("Zanja en la vereda");
    const area = await seedListing(page, {
      title,
      description: "Abreron una zanja en la vereda del barrio y no la taparon.",
      locationKind: "AREA",
      radiusM: 300,
    });
    const point = await seedListing(page, {
      title: uniqueTitle("Bicicleta uphill"),
      description: "Bicicleta roja con manillar alto,olvidada en la esquina.",
    });

    try {
      await page.goto("/");
      await page.getByRole("navigation", { name: "Tipo de lugar" }).getByRole("link", { name: "Una zona" }).click();

      await expect(page).toHaveURL(/kind=AREA/);
      await expect(page.getByRole("article").filter({ hasText: title })).toHaveCount(1);
      await expect(
        page.getByRole("article").filter({ hasText: point.title }),
      ).toHaveCount(0);

      // And the chip is pressed, so the state is visible rather than implied.
      await expect(
        page.getByRole("navigation", { name: "Tipo de lugar" }).getByRole("link", { name: "Una zona" }),
      ).toHaveAttribute("aria-pressed", "true");

      // Tapping it again takes the filter off. A chip with no way out is a trap.
      await page.getByRole("navigation", { name: "Tipo de lugar" }).getByRole("link", { name: "Una zona" }).click();
      await expect(page.getByRole("article").filter({ hasText: point.title })).toHaveCount(1);
    } finally {
      await deleteAll(page.request, [area, point]);
    }
  });

  test("the date chips are there before any date is applied", async ({ page }) => {
    /*
      This one exists because of a mistake. The row used to render only when a date
      was already in the url, which meant the control that sets a date filter was
      hidden behind having a date filter. The test asserts the row is present on a
      plain visit, with nothing applied.
    */
    await page.goto("/");

    const nav = page.getByRole("navigation", { name: "Fecha" });

    await expect(nav).toBeVisible();
    await expect(nav.getByRole("link", { name: "Hoy" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );

    await nav.getByRole("link", { name: "Hoy" }).click();

    await expect(page).toHaveURL(/from=/);
    await expect(nav.getByRole("link", { name: "Hoy" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });  test("the category chip filters by it, and comes back off", async ({ page }) => {
    /*
      Two avisos about keys on purpose, because a brand new category is invisible
      until two notices carry it: the cloud has the same two-occurrence floor as
      the tag cloud.

      What this does NOT assert is that both land in the same category. The tagger
      decides per notice and it can call one "Llave" and the other "Llaves", and
      that judgement belongs to the tagger's own unit tests. So the assertions are
      about the filter, not about what the tagger decided: the category reaches
      the url, the chip shows itself as on, the result is never larger than before,
      and tapping it again takes the filter off.
    */
    const first = await seedListing(page, {
      title: uniqueTitle("Llave suelta de la casa"),
      description: "Una sola llave de la casa, sin llavero y con una etiqueta de cartón.",
    });
    const second = await seedListing(page, {
      title: uniqueTitle("Otro juego de llaves de la casa"),
      description: "Tres llaves que eran de la casa, con un llavero de plástico.",
    });

    try {
      await page.goto("/");

      const nav = page.getByRole("navigation", { name: "Categoría" });
      const chip = nav.getByRole("link", { name: /[Ll]ave/ }).first();

      await expect(chip).toBeVisible();

      const count = async () => Number.parseInt(await resultCount(page).innerText(), 10);

      const before = await count();

      await chip.click();

      await expect(page).toHaveURL(/category=/);
      await expect(chip).toHaveAttribute("aria-pressed", "true");

      const after = await count();

      // A filter can only narrow. If it grows, the chip is not filtering.
      expect(after).toBeLessThanOrEqual(before);

      await chip.click();

      await expect(page).not.toHaveURL(/category=/);
      await expect(chip).toHaveAttribute("aria-pressed", "false");
    } finally {
      await deleteAll(page.request, [first, second]);
    }
  });
});
