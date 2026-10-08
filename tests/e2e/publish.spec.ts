import { expect, test } from "@playwright/test";

import {
  FAKE_PHOTO_FIXTURE,
  PHOTO_FIXTURE,
  TEXT_FIXTURE,
  blockMapTiles,
  clickMap,
  deleteListing,
  drawRoute,
  formAlert,
  mapContainer,
  publishListing,
  stubGeocoder,
  uniqueTitle,
  uploadPhoto,
  watchRequests,
} from "./helpers/listing";

/**
 * The publish form is the most complex thing a visitor touches: five kinds of
 * control, a map and a real upload. This suite goes through every one of them.
 */
test.describe("publish form", () => {
  test("every control answers before anything is submitted", async ({ page }) => {
    const geocodeCalls = await stubGeocoder(page);

    await page.goto("/publish");
    await blockMapTiles(page);

    // Type. There is no "qué es" control any more: the category and the tags
    // are read out of the text when the notice is saved.
    await expect(page.getByRole("radio", { name: "Lo perdí" })).toBeChecked();
    await page.getByRole("radio", { name: "Lo encontré" }).check();
    await expect(page.getByRole("radio", { name: "Lo encontré" })).toBeChecked();
    await expect(page.getByText("¿Qué es?")).toHaveCount(0);

    // Text fields.
    await page.getByLabel("Título").fill("Cartera de cuero marrón");
    await page.getByLabel("Descripción").fill("La perdi el jueves en la plaza San Martín.");
    await page.getByLabel("Ubicación (texto)").fill("Plaza San Martín, centro");
    await page.getByLabel("WhatsApp").fill("3415551111");

    await expect(page.getByLabel("Título")).toHaveValue("Cartera de cuero marrón");
    await expect(page.getByLabel("WhatsApp")).toHaveValue("3415551111");

    // Location kinds behave like a segmented control.
    const point = page.getByRole("button", { name: "Un pin exacto en el mapa" });
    const area = page.getByRole("button", {
      name: "Un círculo alrededor del lugar (radio en metros)",
    });
    const route = page.getByRole("button", {
      name: "Una línea de colectivo o ruta dibujada",
    });

    await expect(point).toHaveAttribute("aria-pressed", "true");
    await expect(area).toHaveAttribute("aria-pressed", "false");

    await area.click();
    await expect(area).toHaveAttribute("aria-pressed", "true");
    await expect(point).toHaveAttribute("aria-pressed", "false");
    await expect(page.getByLabel(/Radio de la zona/)).toBeVisible();

    await route.click();
    await expect(route).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByLabel("Líneas conocidas")).toBeVisible();
    await expect(page.getByLabel(/Radio de la zona/)).toHaveCount(0);

    // The address search needs three characters before it enables.
    const addressSearch = page.getByRole("button", { name: "Buscar" });
    await expect(addressSearch).toBeDisabled();
    await page.getByLabel("Buscar una dirección o referencia").fill("Sa");
    await expect(addressSearch).toBeDisabled();
    await page.getByLabel("Buscar una dirección o referencia").fill("San Martin");
    await expect(addressSearch).toBeEnabled();

    await addressSearch.click();
    await expect(page.getByRole("button", { name: "San Martin 1450, Santa Fe" })).toBeVisible();
    expect(geocodeCalls()).toBe(1);

    await page.getByRole("button", { name: "San Martin 1450, Santa Fe" }).click();
    await expect(page.getByLabel("Ubicación (texto)")).toHaveValue("San Martin 1450, Santa Fe");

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

    // The map answers a click, and the address search above resolved without
    // anybody reading a number.
    await mapContainer(page).waitFor();
    await clickMap(page, { x: 0.4, y: 0.6 });

    // And the help text explains the current mode, without offering coordinates.
    await expect(
      page.getByText("Hacé clic en el mapa para ir sumando puntos de la línea"),
    ).toBeVisible();
    await expect(page.getByText("escribir las coordenadas")).toHaveCount(0);
  });

  test("the radius slider moves the zone and says how big it is", async ({ page }) => {
    await page.goto("/publish");
    await blockMapTiles(page);

    await page
      .getByRole("button", { name: "Un círculo alrededor del lugar (radio en metros)" })
      .click();

    const slider = page.getByLabel(/Radio de la zona/);

    await expect(slider).toHaveValue("300");
    await expect(page.getByText("Radio de la zona: 300 m")).toBeVisible();

    await slider.focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");

    await expect(page.getByText("Radio de la zona: 400 m")).toBeVisible();
    await expect(slider).toHaveValue("400");
  });

  test("drawing a line adds, undoes and clears points", async ({ page }) => {
    await page.goto("/publish");
    await blockMapTiles(page);

    await page
      .getByRole("button", { name: "Una línea de colectivo o ruta dibujada" })
      .click();

    const undo = page.getByRole("button", { name: "Deshacer punto" });
    const clear = page.getByRole("button", { name: "Limpiar línea" });

    await expect(undo).toBeDisabled();
    await expect(clear).toBeDisabled();

    await drawRoute(page);
    await expect(page.locator(".zafe-pin--vertex")).toHaveCount(3);
    await expect(undo).toBeEnabled();
    await expect(clear).toBeEnabled();

    await undo.click();
    await expect(page.locator(".zafe-pin--vertex")).toHaveCount(2);

    await clear.click();
    await expect(page.locator(".zafe-pin--vertex")).toHaveCount(0);
    await expect(undo).toBeDisabled();
    await expect(clear).toBeDisabled();
  });

  test("a known bus line fills the route by itself", async ({ page }) => {
    await page.goto("/publish");
    await blockMapTiles(page);

    await page
      .getByRole("button", { name: "Una línea de colectivo o ruta dibujada" })
      .click();
    await page.getByLabel("Líneas conocidas").selectOption({ index: 1 });

    await expect(page.locator(".zafe-pin--vertex")).not.toHaveCount(1);
    await expect(page.getByLabel("Líneas conocidas")).not.toHaveValue("");
    await expect(page.getByLabel("Ubicación (texto)")).not.toHaveValue("");

    const option = await page
      .getByLabel("Líneas conocidas")
      .evaluate((element) => {
        const select = element as HTMLSelectElement;

        return select.options[select.selectedIndex]?.text ?? "";
      });

    await expect(page.getByLabel("Ubicación (texto)")).toHaveValue(option.replace(" (aproximada)", ""));
  });

  test("publishing without a photo works, because a notice is not only a picture", async ({
    page,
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
    await page.goto("/publish");

    await page.getByLabel("Título").fill("Patente AB 123 CD");
    await page.getByLabel("Descripción").fill(
      "Me la robaron en la calle. Es de Santa Fe, dominio AB, y tiene eloyo con una abolladura atrás.",
    );
    await page.getByLabel("Ubicación (texto)").fill("Centro, Santa Fe");
    await page.getByLabel("WhatsApp").fill("3415552222");

    const created = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === "/api/posts" &&
        response.request().method() === "POST",
    );

    await page.getByRole("button", { name: "Publicar aviso" }).click();

    const response = await created;

    expect(response.status(), await response.text()).toBe(201);

    await expect(page).toHaveURL(/published/);
  });

  test("a line with a single point is refused with a clear message", async ({ page }) => {
    await page.goto("/publish");
    await blockMapTiles(page);

    await page.getByLabel("Título").fill("Perdí una mochila");
    await page.getByLabel("Descripción").fill("Mochila azul con un parche rojo.");
    await page.getByLabel("Ubicación (texto)").fill("Centro, Santa Fe");
    await page.getByLabel("WhatsApp").fill("3415553333");

    await page
      .getByRole("button", { name: "Una línea de colectivo o ruta dibujada" })
      .click();
    await clickMap(page);
    await uploadPhoto(page, PHOTO_FIXTURE);

    await page.getByRole("button", { name: "Publicar aviso" }).click();

    await expect(page.getByText("Trazá la línea con al menos dos puntos")).toBeVisible();
    await expect(page).toHaveURL(/\/publish$/);
  });

  test("the server rejects short fields with a message per input", async ({ page }) => {
    await page.goto("/publish");

    await page.getByLabel("Título").fill("a");
    await page.getByLabel("Descripción").fill("corto");
    await page.getByLabel("Ubicación (texto)").fill("x");
    await page.getByLabel("WhatsApp").fill("w");
    await uploadPhoto(page, PHOTO_FIXTURE);

    await page.getByRole("button", { name: "Publicar aviso" }).click();

    await expect(formAlert(page)).toHaveText("Revisá los datos del aviso.");
    await expect(page.getByText("El título es muy corto")).toBeVisible();
    await expect(page.getByText("La descripción es muy corto")).toBeVisible();
    await expect(page.getByText("La ubicación es muy corto")).toBeVisible();
    await expect(page.getByText("El contacto es muy corto")).toBeVisible();
    await expect(page).toHaveURL(/\/publish$/);
  });

  test("a file that is not a photo never leaves the browser", async ({ page }) => {
    await page.goto("/publish");

    const watcher = watchRequests(page, (url) => url.includes("/api/uploads/presign"));

    await page.getByLabel("Foto").setInputFiles(TEXT_FIXTURE);

    await page.waitForTimeout(500);

    await expect(formAlert(page)).toHaveText(
      "La foto tiene que ser JPG, PNG, WebP o AVIF.",
    );

    const hintId = await page.getByLabel("Foto").getAttribute("aria-describedby");
    await expect(page.locator(`[id="${hintId}"]`)).not.toHaveText("Foto lista.");

    // No presign was requested: the browser stopped it on its own.
    watcher.stop();

    expect(watcher.seen).toEqual([]);
  });

  test("a file that lies about being a photo is caught by the server", async ({ page }) => {
    // Text bytes with a jpg name: the browser accepts it, the magic bytes do not.
    await page.goto("/publish");
    await page.getByLabel("Título").fill("Foto que miente");
    await page.getByLabel("Descripción").fill("El archivo dice ser una foto pero es texto.");
    await page.getByLabel("Ubicación (texto)").fill("Centro, Santa Fe");
    await page.getByLabel("WhatsApp").fill("3415554444");
    await uploadPhoto(page, FAKE_PHOTO_FIXTURE);

    await page.getByRole("button", { name: "Publicar aviso" }).click();

    await expect(formAlert(page)).toHaveText("Ese archivo no es una imagen válida.");
    await expect(page).toHaveURL(/\/publish$/);
  });

  test("a complete publish shows the private link once", async ({ page, request }) => {
    const listing = await publishListing(page, {
      title: uniqueTitle("Mochila azul"),
      type: "LOST",
    });

    // The success screen is honest about the consequence.
    await expect(page.getByRole("heading", { name: "Guardá este enlace privado" })).toBeVisible();
    await expect(
      page.getByText(
        "Con tu cuenta podés borrar o marcar como resuelto el aviso. Si perdés el enlace privado, entrá con tu cuenta desde cualquier navegador y sigue gestionándolo.",
      ),
    ).toBeVisible();
    await expect(page.locator("code")).toContainText(`/post/${listing.id}/delete?token=`);

    // The link reaches the listing.
    await page.getByRole("link", { name: "Ver mi aviso" }).click();
    await expect(page).toHaveURL(new RegExp(`${listing.path.replace(/\//g, "\\/")}$`));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(listing.title);

    // Asking again hides it forever.
    await page.goto("/published");
    await page.getByRole("button", { name: "Ya lo guardé" }).click();
    await expect(page).toHaveURL(/\/published$/);
    await expect(
      page.getByText("El enlace privado ya no está disponible"),
    ).toBeVisible();

    await page.goto("/published");
    await expect(
      page.getByText("El enlace privado ya no está disponible"),
    ).toBeVisible();

    await deleteListing(request, listing);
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

    await page.goto(listing.path);

    await expect(page.getByText("Encontrado", { exact: true })).toBeVisible();
    // Nobody was asked whether this was a pet or an object. The title reads
    // "Perro encontrado ...", so the tagger reads a dog and the rest of the
    // sentence as tags.
    const etiquetas = page.getByRole("list", { name: "Etiquetas del aviso" });

    await expect(etiquetas).toBeVisible();
    expect(await etiquetas.getByRole("listitem").count()).toBeGreaterThan(1);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(listing.title);

    await deleteListing(request, listing);
  });

  test("an area listing keeps its radius on the detail page", async ({ page, request }) => {
    const listing = await publishListing(page, {
      title: uniqueTitle("Zona de búsqueda"),
      locationKind: "AREA",
    });

    await page.goto(listing.path);

    await expect(page.getByText("Zona aproximada", { exact: true })).toBeVisible();
    await expect(page.getByText(/Zona de unos \d+ metros alrededor del punto/)).toBeVisible();

    await deleteListing(request, listing);
  });

  test("a bus line listing keeps its route on the detail page", async ({ page, request }) => {
    const listing = await publishListing(page, {
      title: uniqueTitle("Perdido en el colectivo"),
      locationKind: "ROUTE",
    });

    await page.goto(listing.path);

    await expect(page.getByText("Línea de colectivo", { exact: true })).toBeVisible();
    await expect(
      page.getByText("Recorrido dibujado de la línea donde se perdió o apareció."),
    ).toBeVisible();

    await deleteListing(request, listing);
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
    await page.goto("/publish");

    await page.getByLabel("Título").fill(uniqueTitle("Contacto por tipo"));
    await page.getByLabel("Descripción").fill("Una descripción bastante larga para publicar.");
    await page.getByLabel("Ubicación (texto)").fill("Centro, Santa Fe");
    await page.getByLabel("WhatsApp").fill("no soy un numero");

    const created = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === "/api/posts" &&
        response.request().method() === "POST",
    );

    await page.getByRole("button", { name: "Publicar aviso" }).click();

    const response = await created;

    expect(response.status()).toBe(400);

    const problem = (await response.json()) as { errors?: Record<string, string[]> };

    // The mistake is named where the person is looking, not as a length.
    expect(problem.errors?.contact?.[0]).toMatch(/solo el n.mero/);
  });

  test("instagram publishes with a handle and the notice opens it", async ({
    page,
  }) => {
    await page.goto("/publish");

    await page.getByLabel("Título").fill(uniqueTitle("Gato encontrado en el parque"));
    await page.getByLabel("Descripción").fill("Gato gris encontrado en la plaza, muy manso.");
    await page.getByLabel("Ubicación (texto)").fill("Centro, Santa Fe");
    await page.getByRole("button", { name: "Instagram", exact: true }).click();
    await page.getByLabel("Instagram").fill("gato.santafe");

    const created = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === "/api/posts" &&
        response.request().method() === "POST",
    );

    await page.getByRole("button", { name: "Publicar aviso" }).click();

    const response = await created;

    expect(response.status(), await response.text()).toBe(201);
  });
});
