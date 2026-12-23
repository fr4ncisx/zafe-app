import { expect, test } from "@playwright/test";
import { TOKEN_COOKIE } from "../../src/lib/token-cookie";

import {
  FAKE_PHOTO_FIXTURE,
  TEXT_FIXTURE,
  advanceToContactStep,
  advanceToLocationStep,
  blockMapTiles,
  clickMap,
  deleteListing,
  fillPublishForm,
  mapContainer,
  privateTokenFromSetCookie,
  publishListing,
  stubGeocoder,
  uniqueTitle,
  watchRequests,
  type PublishedListing,
} from "./helpers/listing";

/**
 * The publish form is the most complex thing a visitor touches: five kinds of
 * control, a map and a real upload. This suite goes through every one of them.
 */
test.describe("publish form", () => {
  test("validation focuses the first error and the next step heading", async ({ page }) => {
    await blockMapTiles(page);
    await page.goto("/publish");
    const title = page.getByLabel("Título del aviso");
    const description = page.getByLabel("Descripción y detalles");
    const next = page.getByRole("button", { name: "Continuar a Ubicación" });
    const announcement = page.locator("form").getByRole("alert", { includeHidden: true });
    await expect(announcement).toBeEmpty();
    await next.click();
    await expect(title).toBeFocused();
    await expect(title).toHaveAccessibleDescription(/al menos 4 caracteres/);
    const titleError = "Escribí un título de al menos 4 caracteres.";
    await expect(announcement).toHaveText(titleError);
    const previousMessage = await announcement.evaluateHandle((element) => element.firstChild);
    await next.click();
    await expect.poll(() => announcement.evaluate(
      (element, previous) => element.firstChild !== previous && element.textContent,
      previousMessage,
    )).toBe(titleError);

    await title.fill("Mochila roja");
    await expect(announcement).toBeEmpty();
    await next.click();
    await expect(description).toBeFocused();
    await expect(announcement).toHaveText("Escribí una descripción de al menos 4 caracteres.");
    await description.fill("Perdida en la plaza.");
    await advanceToLocationStep(page);
    await expect(page.getByRole("heading", { name: "¿Dónde ocurrió?" })).toBeFocused();
    await expect(announcement).toBeEmpty();
  });

  test("the default pin and edited address do not confirm a location", async ({ page }) => {
    await stubGeocoder(page);
    await blockMapTiles(page);
    await page.goto("/publish");
    await page.getByLabel("Título del aviso").fill("Mochila roja");
    await page.getByLabel("Descripción y detalles").fill("Perdida en la plaza.");
    await advanceToLocationStep(page);
    const field = page.getByRole("combobox", { name: "Ubicación (texto)" });
    const next = page.getByRole("button", { name: "Continuar a Contacto" });
    await next.click();
    await expect(field).toBeFocused();
    await expect(field).toHaveAccessibleDescription(/Elegí una dirección/);
    await field.fill("San Martin");
    await page.getByRole("option", { name: "San Martin 1450, Santa Fe" }).click();
    await field.fill("Otra dirección");
    await next.click();
    await expect(field).toHaveAccessibleDescription(/Elegí una dirección/);
  });

  test("every control answers before anything is submitted", async ({ page }) => {
    const geocodeCalls = await stubGeocoder(page);

    await page.goto("/publish");
    await blockMapTiles(page);

    // Type. There is no "qué es" control any more: the category and the tags
    // are read out of the text when the notice is saved.
    await expect(page.getByRole("radio", { name: "Lo perdí" })).toBeChecked();
    await page.getByText("Lo encontré", { exact: true }).click();
    await expect(page.getByRole("radio", { name: "Lo encontré" })).toBeChecked();
    await expect(page.getByText("¿Qué es?")).toHaveCount(0);

    // Text fields.
    await page.getByLabel("Título del aviso").fill("Cartera de cuero marrón");
    await page.getByLabel("Descripción y detalles").fill("La perdi el jueves en la plaza San Martín.");
    await expect(page.getByLabel("Título del aviso")).toHaveValue("Cartera de cuero marrón");
    await advanceToLocationStep(page);

    // Location kinds behave like a segmented control.
    const point = page.getByRole("button", { name: "Punto exacto", exact: true });
    const area = page.getByRole("button", {
      name: "Rango aproximado",
    });
    const route = page.getByRole("button", {
      name: "En colectivo",
    });

    await expect(point).toHaveAttribute("aria-pressed", "true");
    await expect(area).toHaveAttribute("aria-pressed", "false");

    // The address search needs three characters before it enables.
    const address = page.getByLabel("Ubicación (texto)");
    await address.fill("Sa");
    await address.fill("San Martin");

    const suggestion = page.getByRole("option", { name: "San Martin 1450, Santa Fe" });

    await expect(suggestion).toBeVisible();
    expect(geocodeCalls()).toBe(1);

    await address.press("ArrowDown");
    await expect(suggestion).toHaveAttribute("aria-selected", "true");
    await address.press("Escape");
    await expect(address).toHaveValue("San Martin");
    await expect(address).toHaveAttribute("aria-expanded", "false");
    await address.press("ArrowDown");
    await address.press("Enter");
    await expect(address).toBeFocused();
    await expect(address).toHaveValue("San Martin 1450, Santa Fe");

    /*
      There are no latitude and longitude fields, and this used to assert that they
      could be typed.

      A coordinate a person types is a coordinate nobody checks against the map: one
      digit in the wrong place puts a notice in the middle of the river, and it
      looks like an answer. It is also not a thing anybody who lost their keys can
      do. The map and the address search are the only two ways in, and both are
      below.
    */
    await expect(page.getByLabel("Latitud")).toHaveCount(0);
    await expect(page.getByLabel("Longitud")).toHaveCount(0);

    // The map answers a click without asking anyone to read coordinates.
    await mapContainer(page).waitFor();
    await clickMap(page, { x: 0.4, y: 0.6 });
    await expect(page.getByText("escribir las coordenadas")).toHaveCount(0);

    await area.click();
    await expect(area).toHaveAttribute("aria-pressed", "true");
    await expect(point).toHaveAttribute("aria-pressed", "false");
    await expect(page.getByText("Rango de búsqueda")).toBeVisible();
    await expect(page.getByRole("button", { name: "300 m 3 cuadras" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    await route.click();
    const busRoute = page.getByLabel("Línea de colectivo");

    await expect(route).toHaveAttribute("aria-pressed", "true");
    await expect(busRoute).toHaveValue("");
    await expect(page.getByLabel("Ubicación (texto)")).toHaveCount(0);
    await page.getByRole("button", { name: /Continuar a Contacto/ }).click();
    await expect(page.getByText("Elegí la línea de colectivo donde ocurrió.")).toBeVisible();
    await busRoute.selectOption("linea-1");
    await expect(busRoute).toHaveValue("linea-1");

    await advanceToContactStep(page);
    await page.getByLabel("WhatsApp").fill("3415551111");
    await expect(page.getByLabel("WhatsApp")).toHaveValue("3415551111");
  });

  test("the radius presets update the selected search zone", async ({ page }) => {
    await page.goto("/publish");
    await blockMapTiles(page);
    await advanceToLocationStep(page);

    await page
      .getByRole("button", { name: "Rango aproximado", exact: true })
      .click();

    const threeBlocks = page.getByRole("button", { name: "300 m 3 cuadras" });
    const fiveBlocks = page.getByRole("button", { name: "500 m 5 cuadras" });

    await expect(threeBlocks).toHaveAttribute("aria-pressed", "true");
    await fiveBlocks.click();
    await expect(fiveBlocks).toHaveAttribute("aria-pressed", "true");
    await expect(threeBlocks).toHaveAttribute("aria-pressed", "false");
  });

  test("the bus route mode requires a chosen line", async ({ page }) => {
    await page.goto("/publish");
    await blockMapTiles(page);
    await advanceToLocationStep(page);

    await page.getByRole("button", { name: "En colectivo", exact: true }).click();

    const route = page.getByRole("button", { name: "En colectivo", exact: true });
    const busLine = page.getByLabel("Línea de colectivo");

    await route.click();
    await expect(busLine).toHaveValue("");
    await page.getByRole("button", { name: /Continuar a Contacto/ }).click();
    const routeError = page.getByText("Elegí la línea de colectivo donde ocurrió.");
    await expect(routeError).toBeVisible();

    await busLine.selectOption("linea-1");
    await expect(routeError).toHaveCount(0);
    await page.getByRole("button", { name: /Continuar a Contacto/ }).click();
    await expect(page.getByRole("button", { name: "WhatsApp", exact: true })).toBeVisible();
  });

  test("a known bus line fills the route by itself", async ({ page }) => {
    await page.goto("/publish");
    await blockMapTiles(page);
    await advanceToLocationStep(page);

    await page.getByRole("button", { name: "En colectivo", exact: true }).click();
    await page.getByLabel("Línea de colectivo").selectOption({ index: 1 });

    await expect(page.getByLabel("Línea de colectivo")).not.toHaveValue("");
    await expect(page.getByLabel("Ubicación (texto)")).toHaveCount(0);
    await expect(page.locator(".zafe-pin")).toHaveCount(1);
  });

  test("publishing without a photo works, because a notice is not only a picture", async ({
    page,
    request,
  }) => {
    /*
      This test used to assert the opposite: that a notice without a photograph
      was refused before the request left the browser, with the message "Subi una
      foto antes de publicar".

      That was wrong. A licence plate with nothing to photograph, a document, a set
      of keys on a ring: the title and the zone already identify them and the
      search folds accents, so "patente AB123CD" is findable. Refusing the notice
      bought nothing and cost the most common lost and found case in the country,
      which is the one the site exists for.
    */
    const listing = await publishListing(page, {
      title: uniqueTitle("Patente AB 123 CD"),
      description:
        "Me la robaron en la calle. Es de Santa Fe, dominio AB, y tiene una abolladura atrás.",
      locationLabel: "Centro, Santa Fe",
      contact: "3415552222",
      photo: null,
    });

    try {
      expect(listing.photoUrl).toBeNull();
      await expect(page).toHaveURL(/published/);

      await page.goto(listing.path);
      await expect(page.getByText("Sin foto")).toBeVisible();
    } finally {
      await deleteListing(request, listing);
    }
  });

  test("the api rejects a bus listing without a selected line", async ({ page }) => {
    await page.goto("/");

    const response = await page.request.post("/api/posts", {
      data: {
        type: "LOST",
        title: "Perdí una mochila",
        description: "Mochila azul con un parche rojo.",
        locationLabel: "Línea de colectivo",
        locationKind: "ROUTE",
        lat: -31.6333,
        lng: -60.7,
        contact: "3415551234",
        contactKind: "WHATSAPP",
      },
    });

    expect(response.status()).toBe(400);
    const problem = (await response.json()) as { errors?: Record<string, string[]> };
    expect(problem.errors?.routeId?.[0]).toMatch(/Elegí la línea de colectivo/i);
  });

  test("the server rejects short fields with a message per input", async ({ page }) => {
    await page.goto("/");

    const response = await page.request.post("/api/posts", {
      data: {
        type: "LOST",
        title: "a",
        description: "abc",
        locationLabel: "x",
        locationKind: "POINT",
        lat: -31.6333,
        lng: -60.7,
        contact: "w",
        contactKind: "WHATSAPP",
      },
    });

    expect(response.status()).toBe(400);

    const problem = (await response.json()) as { errors?: Record<string, string[]> };

    expect(problem.errors?.title?.[0]).toMatch(/muy corto/i);
    expect(problem.errors?.description?.[0]).toMatch(/muy corto/i);
    expect(problem.errors?.locationLabel?.[0]).toMatch(/muy corto/i);
    expect(problem.errors?.contact?.[0]).toMatch(/WhatsApp|n.mero/i);
  });

  test("a file that is not a photo never leaves the browser", async ({ page }) => {
    await page.goto("/publish");
    await advanceToLocationStep(page);
    await advanceToContactStep(page);

    const watcher = watchRequests(page, (url) => url.includes("/api/uploads/analyze"));

    await page.getByLabel("Foto", { exact: true }).setInputFiles(TEXT_FIXTURE);

    await expect(page.getByRole("alert").filter({ hasText: "Elegí una foto" })).toHaveText("Elegí una foto JPG, PNG, WebP o AVIF de hasta 5 MB.");

    await expect(page.getByText("Foto lista para publicar", { exact: true })).toHaveCount(0);

    // No presign was requested: the browser stopped it on its own.
    watcher.stop();

    expect(watcher.seen).toEqual([]);
  });

  test("a file that lies about being a photo is caught by the server", async ({ page }) => {
    // Text bytes with a jpg name: the browser accepts it, the magic bytes do not.
    await fillPublishForm(page, {
      title: "Foto que miente",
      description: "El archivo dice ser una foto pero es texto.",
      locationLabel: "Centro, Santa Fe",
      contact: "3415554444",
      photo: FAKE_PHOTO_FIXTURE,
    });

    await expect(page.getByRole("alert").filter({ hasText: "Elegí una foto" })).toBeVisible();
    await expect(page.getByText("Foto revisada y lista para publicar.")).toHaveCount(0);
    await expect(page).toHaveURL(/\/publish$/);
  });

  test("the private link stays available until the temporary cookie expires", async ({ page, request }) => {
    const listing = await publishListing(page, {
      title: uniqueTitle("Mochila azul"),
      type: "LOST",
    });

    try {
      // The success screen is honest about the consequence.
      await expect(
        page.getByRole("heading", { name: "Enlace privado de tu aviso" }),
      ).toBeVisible();
      await expect(
        page.getByText(/Podés resolverlo o borrarlo desde «Mis avisos»/),
      ).toBeVisible();
      await expect(
        page.getByText(/permite resolver o borrar el aviso sin iniciar sesión/),
      ).toBeVisible();
      await expect(page.getByRole("textbox", { name: "Enlace privado", exact: true })).toHaveValue(
        new RegExp(`/post/${listing.id}/delete\\?token=`),
      );

      await page.getByRole("link", { name: "Ver mi aviso" }).click();
      await expect(page).toHaveURL(new RegExp(`${listing.path.replace(/\//g, "\\/")}$`));
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(listing.title);

      await page.goto("/published");
      await expect(page.getByRole("textbox", { name: "Enlace privado", exact: true })).toBeVisible();
      await expect(page.getByRole("link", { name: "Ir a Mis avisos" })).toBeVisible();
      await page.context().clearCookies({ name: TOKEN_COOKIE });
      await page.reload();
      await expect(
        page.getByRole("heading", { name: "Volvé a tus avisos" }),
      ).toBeVisible();
      await expect(page.getByText(/El enlace privado ya no se muestra acá/)).toBeVisible();
      await expect(
        page.getByText(/para resolverlo o borrarlo/),
      ).toBeVisible();

      await page.goto("/published");
      await expect(
        page.getByRole("heading", { name: "Volvé a tus avisos" }),
      ).toBeVisible();
    } finally {
      await deleteListing(request, listing);
    }
  });

  test("a found pet is filed as a pet, read out of the text", async ({
    page,
    request,
  }) => {
    const listing = await publishListing(page, {
      title: uniqueTitle("Perro encontrado"),
      description: "Perro colorado con collar verde, responde al nombre Fito.",
      type: "FOUND",
    });

    try {
      await page.goto(listing.path);

      await expect(page.getByText("Encontrado", { exact: true })).toBeVisible();
      // Nobody was asked whether this was a pet or an object. The title reads
      // "Perro encontrado ...", so the tagger reads a dog and the rest of the
      // sentence as tags.
      const etiquetas = page.getByRole("list", { name: "Etiquetas del aviso" });

      await expect(etiquetas).toBeVisible();
      expect(await etiquetas.getByRole("listitem").count()).toBeGreaterThan(1);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(listing.title);
    } finally {
      await deleteListing(request, listing);
    }
  });

  test("an area listing keeps its radius on the detail page", async ({ page, request }) => {
    const listing = await publishListing(page, {
      title: uniqueTitle("Zona de búsqueda"),
      locationKind: "AREA",
    });

    try {
      await page.goto(listing.path);

      await expect(page.getByText("Zona aproximada", { exact: true })).toBeVisible();
      await expect(page.getByText(/Zona de unos \d+ metros alrededor del punto/)).toBeVisible();
    } finally {
      await deleteListing(request, listing);
    }
  });

  test("a bus line listing keeps its route on the detail page", async ({ page, request }) => {
    const listing = await publishListing(page, {
      title: uniqueTitle("Perdido en el colectivo"),
      locationKind: "ROUTE",
    });

    try {
      await page.goto(listing.path);

      await expect(page.getByText("Línea de colectivo", { exact: true })).toBeVisible();
      await expect(
        page.getByText("Recorrido dibujado de la línea donde se perdió o apareció."),
      ).toBeVisible();
    } finally {
      await deleteListing(request, listing);
    }
  });

  /*
    The contact is a way to be reached, not a string.

    One free text field meant typing "WhatsApp 341 555 1234" and getting that
    sentence back to read off the screen into another app. Now the kind is chosen
    first, the field asks for the shape the application needs, and the reader gets
    a button that opens it instead of a number to retype.
  */
  test("a handle in the whatsapp box is refused in the field that is wrong", async ({
    page,
  }) => {
    await fillPublishForm(page, {
      title: uniqueTitle("Contacto por tipo"),
      description: "Una descripción bastante larga para publicar.",
      locationLabel: "Centro, Santa Fe",
      contact: "no soy un numero",
    });

    await page.getByRole("button", { name: "Publicar aviso" }).click();

    // The browser catches the wrong contact shape before making a request.
    await expect(page.getByLabel("WhatsApp")).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByText(/Escribí solo el número, sin letras ni símbolos/)).toBeVisible();
  });

  test("instagram publishes with a handle and the notice opens it", async ({
    page,
    request,
  }) => {
    const title = uniqueTitle("Gato encontrado en el parque");
    let listing: PublishedListing | null = null;

    try {
      await fillPublishForm(page, {
        title,
        description: "Gato gris encontrado en la plaza, muy manso.",
        locationLabel: "Centro, Santa Fe",
        contact: "gato.santafe",
        contactKind: "INSTAGRAM",
      });

      const created = page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname === "/api/posts" &&
          response.request().method() === "POST",
      );

      await page.getByRole("button", { name: "Publicar aviso" }).click();

      const response = await created;

      expect(response.status(), await response.text()).toBe(201);

      const body = (await response.json()) as {
        id: string;
        path: string;
        photoUrl: string | null;
      };

      listing = {
        id: body.id,
        path: body.path,
        token: privateTokenFromSetCookie((await response.allHeaders())["set-cookie"]),
        title,
        contact: "gato.santafe",
        contactKind: "INSTAGRAM",
        photoUrl: body.photoUrl,
      };

      expect(listing.token).toBeTruthy();
      await expect(page).toHaveURL(/published/);
      await page.goto(listing.path);
      await page.getByRole("button", { name: "Tu contacto" }).click();

      const instagram = page.getByRole("link", { name: "Abrir en Instagram" });

      await expect(instagram).toHaveAttribute("href", "https://instagram.com/gato.santafe");
    } finally {
      if (listing) {
        await deleteListing(request, listing);
      }
    }
  });
});
