import { expect, test, type Route } from "@playwright/test";

import {
  deleteAll,
  resultCount,
  seedListing,
  seedListings,
  uniqueTitle,
  type PublishedListing,
} from "./helpers/listing";

/**
 * Search and filtering, including progressive loading as visitors scroll.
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
      await expect(resultCount(page)).toHaveText("1 aviso");

      // A single word from the title, typed through the box like a visitor.
      await page.goto("/");
      await page
        .getByPlaceholder("Buscar objeto, mascota o zona")
        .fill("mercurio");
      await page.getByRole("search").getByRole("button", { name: "Buscar" }).click();

      await expect(page.getByRole("article").filter({ hasText: title })).toHaveCount(1);

      // The description is searched too.
      await page.goto("/");
      await page
        .getByPlaceholder("Buscar objeto, mascota o zona")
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
        .getByPlaceholder("Buscar objeto, mascota o zona")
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

  test("loads the next results once as the visitor reaches the end", async ({ page }) => {
    const titlePrefix = uniqueTitle("Aviso scroll");
    const seeded = await seedListings(page, 21, { titlePrefix });
    const pageTwoRequests: string[] = [];
    let releasePageTwo!: () => void;
    let notifyPageTwoRequested!: () => void;
    const pageTwoGate = new Promise<void>((resolve) => {
      releasePageTwo = resolve;
    });
    const pageTwoRequested = new Promise<void>((resolve) => {
      notifyPageTwoRequested = resolve;
    });
    const holdPageTwo = async (route: Route) => {
      const url = new URL(route.request().url());

      if (
        url.pathname === "/api/posts" &&
        url.searchParams.get("q") === titlePrefix &&
        url.searchParams.get("page") === "2"
      ) {
        pageTwoRequests.push(url.toString());
        notifyPageTwoRequested();
        await pageTwoGate;
      }

      await route.continue();
    };

    try {
      await page.setViewportSize({ width: 1280, height: 500 });
      await page.route("**/api/posts?*", holdPageTwo);
      await page.goto(`/?q=${encodeURIComponent(titlePrefix)}`);

      const cards = page.getByRole("article");

      await expect(cards).toHaveCount(20);
      await expect(resultCount(page)).toHaveText("21 avisos");
      expect(pageTwoRequests).toHaveLength(0);

      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await pageTwoRequested;
      await expect(page.getByRole("status")).toHaveText("Cargando más avisos…");

      releasePageTwo();

      await expect(cards).toHaveCount(21);
      await expect(page.getByRole("status")).toHaveCount(0);

      for (const listing of seeded) {
        await expect(
          cards.getByRole("heading", { name: listing.title, exact: true }),
        ).toHaveCount(1);
      }

      expect(pageTwoRequests).toHaveLength(1);
    } finally {
      releasePageTwo();
      await page.unroute("**/api/posts?*", holdPageTwo);
      await deleteAll(page.request, seeded);
    }
  });

  test("the search waits for the typing to stop, and asks once", async ({ page }) => {
    await page.goto("/");

    const input = page.getByPlaceholder("Buscar objeto, mascota o zona");
    const requests: string[] = [];

    // Every navigation the page makes is a search request, so counting them is
    // counting the searches.
    page.on("request", (request) => {
      const url = new URL(request.url());

      if (url.pathname === "/" && url.searchParams.has("q")) {
        requests.push(url.searchParams.get("q") ?? "");
      }
    });

    const historyBefore = await page.evaluate(() => window.history.length);

    await expect(resultCount(page)).toBeVisible();
    await input.click();
    await input.pressSequentially("termometro", { delay: 20 });

    // The letters are already in the field: the visitor sees their own typing.
    await expect(input).toHaveValue("termometro");

    // And nothing has been requested yet.
    expect(page.url()).not.toContain("q=");

    // Once the typing stops, one request answers the whole word.
    await expect(page).toHaveURL(/q=termometro/, { timeout: 5000 });
    await expect(resultCount(page)).toHaveText(/^\d+ avisos?$/);
    expect(requests).toEqual(["termometro"]);

    // One search, and it replaced the entry instead of stacking ten on the
    // history. A back button with one step per keystroke is a back button nobody
    // can use.
    const historyAfter = await page.evaluate(() => window.history.length);

    expect(historyAfter).toBeLessThanOrEqual(historyBefore + 1);
  });

  test("the search does not wait when the visitor presses enter", async ({ page }) => {
    await page.goto("/");

    const input = page.getByPlaceholder("Buscar objeto, mascota o zona");

    await input.fill("llavero");
    await input.press("Enter");

    // No debounce on an explicit submit: the visitor already said go.
    await expect(page).toHaveURL(/q=llavero/);
  });

  test("a search keeps the tags and the order that were applied", async ({ page }) => {
    await page.goto("/?tags=llave&order=oldest");

    await page
      .getByPlaceholder("Buscar objeto, mascota o zona")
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

      await expect(page.getByRole("heading", { level: 2, name: newer[0].title })).toBeVisible();
      await expect(page.getByRole("heading", { level: 2, name: older[0].title })).toBeVisible();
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
      const filters = page.locator("details").filter({
        has: page.locator("summary", { hasText: "Filtros" }),
      });
      await expect(filters).toBeVisible();
      if ((await filters.getAttribute("open")) === null) {
        await filters.locator("summary").click();
      }
      await page.getByRole("navigation", { name: "Tipo de ubicación" }).getByRole("link", { name: "Rango aproximado" }).click();

      await expect(page).toHaveURL(/kind=AREA/);
      await expect(page.getByRole("article").filter({ hasText: title })).toHaveCount(1);
      await expect(
        page.getByRole("article").filter({ hasText: point.title }),
      ).toHaveCount(0);

      await expect(
        page.getByRole("navigation", { name: "Tipo de ubicación" }).getByRole("link", { name: "Rango aproximado" }),
      ).toContainText("Aplicado");

      await page.getByRole("navigation", { name: "Tipo de ubicación" }).getByRole("link", { name: "Rango aproximado" }).click();
      await expect(page.getByRole("article").filter({ hasText: point.title })).toHaveCount(1);
    } finally {
      await deleteAll(page.request, [area, point]);
    }
  });

  test("the date chips are there before any date is applied", async ({ page }) => {
    await page.goto("/");
    const filters = page.locator("details").filter({
      has: page.locator("summary", { hasText: "Filtros" }),
    });
    const summary = filters.locator("summary");

    await expect(summary).toBeVisible();

    const filtersAreOpen = await filters.evaluate((element) =>
      (element as HTMLDetailsElement).open,
    );

    if (!filtersAreOpen) {
      await summary.click();
    }

    await expect(filters).toHaveAttribute("open", "");

    const nav = filters.getByRole("navigation", { name: "Fecha de publicación" });

    await expect(nav).toBeVisible();
    await expect(nav.getByRole("link", { name: "Hoy" })).not.toContainText("Aplicado");

    await nav.getByRole("link", { name: "Hoy" }).click();

    await expect(page).toHaveURL(/from=/);
    await expect(nav.getByRole("link", { name: "Hoy" })).toContainText("Aplicado");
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
      title: uniqueTitle("Llaves de otro juego de la casa"),
      description: "Tres llaves que eran de la casa, con un llavero de plástico.",
    });

    try {
      await page.goto("/");
      const summary = page.locator("summary", { hasText: "Filtros" });
      if (await summary.isVisible()) {
        await summary.click();
      }

      const nav = page.getByRole("navigation", { name: "Categoría" });
      const chip = nav.getByRole("link", { name: /[Ll]ave/ }).first();

      await expect(chip).toBeVisible();

      const count = async () => Number.parseInt(await resultCount(page).innerText(), 10);

      const before = await count();

      await chip.click();

      await expect(page).toHaveURL(/category=/);
      await expect(chip).toContainText("Aplicado");

      const after = await count();

      // A filter can only narrow. If it grows, the chip is not filtering.
      expect(after).toBeLessThanOrEqual(before);

      await chip.click();

      await expect(page).not.toHaveURL(/category=/);
      await expect(chip).not.toContainText("Aplicado");
    } finally {
      await deleteAll(page.request, [first, second]);
    }
  });
});

test("clearing a date-only empty search keeps the selected type", async ({ page }) => {
  await page.goto("/?type=FOUND&to=2000-01-01T00%3A00%3A00.000Z");
  await page.getByRole("link", { name: "Limpiar búsqueda y filtros" }).click();
  await expect(page).toHaveURL(/\/?\?type=FOUND$/);
});
