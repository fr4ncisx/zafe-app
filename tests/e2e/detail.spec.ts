import { expect, test } from "@playwright/test";

import {
  blockMapTiles,
  deleteAll,
  deleteListing,
  mapContainer,
  publishListing,
  seedListing,
  uniqueTitle,
} from "./helpers/listing";

/**
 * The detail page is where a visitor decides whether to call. The contact is
 * hidden until asked for, the map is read only, and a wrong url has to end up
 * on the canonical one.
 */
let listing: Awaited<ReturnType<typeof publishListing>>;

test.beforeAll(async ({ browser }) => {
  const context = await browser.newContext();
  const page = await context.newPage();

  listing = await publishListing(page, {
    title: uniqueTitle("Llave con llavero dewood"),
    description:
      "La perdi el viernes a la tarde. Tiene un llavero de madera con las iniciales M y A.",
    contact: "3415557777",
      contactKind: "WHATSAPP",
  });

  await context.close();
});

test.afterAll(async ({ request }) => {
  await deleteListing(request, listing);
});

test("shows the whole notice and where to look", async ({ page }) => {
  await blockMapTiles(page);
  await page.goto(listing.path);

  await expect(page.getByRole("heading", { level: 1 })).toHaveText(listing.title);
  await expect(page.getByText("Perdido", { exact: true })).toBeVisible();
  await expect(page.getByText("Punto exacto", { exact: true })).toBeVisible();

  // The category and the tags were read out of the text. Nobody was asked to
  // classify this notice, so the test asserts the group exists rather than which
  // words the tagger happened to pick: the wording is the tagger's business and
  // is pinned by its own unit tests.
  const etiquetas = page.getByRole("list", { name: "Etiquetas del aviso" });

  await expect(etiquetas).toBeVisible();
  expect(await etiquetas.getByRole("listitem").count()).toBeGreaterThan(1);
  await expect(page.getByText(/Publicado (recién publicado|hace)/)).toBeVisible();

  await expect(
    page.getByText("La perdi el viernes a la tarde. Tiene un llavero de madera"),
  ).toBeVisible();

  await expect(page.getByRole("heading", { name: "Dónde buscarlo" })).toBeVisible();
  await expect(page.getByText("Ubicación aproximada, no exacta.")).toBeVisible();

  // The photo is a real image with an accessible name.
  const photo = page.getByRole("img", { name: listing.title }).first();
  await expect(photo).toBeVisible();

  // The map renders read only.
  await expect(mapContainer(page)).toBeVisible();
  await expect(page.getByText("OpenStreetMap")).toBeVisible();
});

test("the contact stays hidden until it is asked for", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto(listing.path);

  const reveal = page.getByRole("button", { name: "Ver contacto" });

  await expect(reveal).toBeVisible();
  await expect(
    page.getByText("El contacto está cifrado. Solo se muestra cuando vos lo pedís."),
  ).toBeVisible();

  // Not in the html before the click.
  expect(await page.content()).not.toContain("3415557777");

  await reveal.click();

  await expect(page.getByText("3415557777")).toBeVisible();
  await expect(reveal).toHaveCount(0);

  await page.getByRole("button", { name: "Copiar" }).click();
  await expect(page.getByRole("button", { name: "Copiado" })).toBeVisible();

  const clipboard = await page.evaluate(() => navigator.clipboard.readText());
  expect(clipboard).toBe("3415557777");
});

test("the contact is not in the server response", async ({ page }) => {
  const response = await page.request.get(listing.path);

  expect(response.status()).toBe(200);
  expect(await response.text()).not.toContain("3415557777");
});

test("share copies the canonical link", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto(listing.path);

  await page.getByRole("button", { name: "Compartir" }).click();

  await expect(page.getByText("Link copiado.")).toBeVisible();

  const clipboard = await page.evaluate(() => navigator.clipboard.readText());
  expect(clipboard).toContain(`/post/${listing.id}/`);
});

test("a wrong slug is redirected to the canonical url", async ({ page }) => {
  const wrong = `/post/${listing.id}/slug-incorrecto`;

  const redirect = await page.request.get(wrong, { maxRedirects: 0 });

  expect(redirect.status()).toBe(307);
  expect(redirect.headers().location).toBe(listing.path);

  await page.goto(wrong);
  await expect(page).toHaveURL(new RegExp(`${listing.path.replace(/\//g, "\\/")}$`));
});

test("an unknown id answers 404 with the search form", async ({ page }) => {
  const id = crypto.randomUUID();

  const response = await page.request.get(`/post/${id}/cualquier-cosa`);

  expect(response.status()).toBe(404);

  await page.goto(`/post/${id}/cualquier-cosa`);

  await expect(
    page.getByRole("heading", { name: "No encontramos esta página" }),
  ).toBeVisible();
  await expect(page.getByPlaceholder("Buscar por nombre, objeto o mascota")).toBeVisible();

  await page.getByRole("link", { name: "Avisos de cosas perdidas" }).click();
  await expect(page).toHaveURL(/\/$/);
});

test("a malformed id answers 404 without touching the database", async ({ page }) => {
  const response = await page.request.get("/post/no-es-un-uuid/cualquier-cosa");

  expect(response.status()).toBe(404);

  await page.goto("/post/no-es-un-uuid/cualquier-cosa");
  await expect(
    page.getByRole("heading", { name: "No encontramos esta página" }),
  ).toBeVisible();
});

test("a resolved notice hides the contact and explains why", async ({ page, request }) => {
  const resolved = await publishListing(page, {
    title: uniqueTitle("Ya lo encontré"),
    description: "Apareció debajo de un banco en la plaza, ya está en casa.",
  });

  const marked = await request.patch(`/api/posts/${resolved.id}/resolved`, {
    headers: { "x-delete-token": resolved.token },
  });

  expect(marked.status()).toBe(200);

  await page.goto(resolved.path);

  await expect(page.getByText("Resuelto", { exact: true })).toBeVisible();
  await expect(page.getByText("Este aviso ya fue resuelto")).toBeVisible();
  await expect(page.getByRole("button", { name: "Ver contacto" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Compartir" })).toBeVisible();

  await deleteListing(request, resolved);
});

test("a card in the list leads to its notice", async ({ page }) => {
  await page.goto(`/?q=${encodeURIComponent(listing.title)}`);

  const card = page.getByRole("heading", { level: 2, name: listing.title });

  await expect(card).toBeVisible();
  await card.click();

  await expect(page).toHaveURL(new RegExp(`${listing.path.replace(/\//g, "\\/")}$`));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(listing.title);
});

  /*
    One framing, and no crop.
   
    The card drew the photo in a 4/3 box and the detail page drew the same
    photograph in a 3/2 box, both with object-cover. So the same picture was cut
    two different ways depending on where you were looking at it, and on a site
    whose whole question is "is this the thing I lost", losing the edges of the
    frame is a functional failure. Now both are 4/3 and both let the whole photo
    show.
  */
  test("the photo is framed the same on the card and on the notice", async ({
    page,
  }) => {
    const listing = await publishListing(page, {
      title: uniqueTitle("Mochila con un parche"),
      description: "Mochila azul marino con un parche bordado y una Correa rota.",
    });

    try {
      const ratio = async (locator: import("@playwright/test").Locator) => {
        const box = await locator.boundingBox();

        return box ? box.width / box.height : 0;
      };

      const fit = async (locator: import("@playwright/test").Locator) =>
        locator.evaluate((node) => getComputedStyle(node).objectFit);

      await page.goto("/");

      const cardImage = page.getByRole("article").filter({ hasText: listing.title }).locator("img");
      const cardRatio = await ratio(cardImage);

      await page.goto(listing.path);

      const detailImage = page.getByRole("img", { name: listing.title }).first();
      const detailRatio = await ratio(detailImage);

      expect(cardRatio).toBeGreaterThan(0);
      expect(detailRatio).toBeGreaterThan(0);

      // The same box, so the same crop, so the person comparing the two sees the
      // same photograph rather than two framings of it.
      expect(Math.abs(cardRatio - detailRatio)).toBeLessThan(0.05);

      // And nothing is cut off: 4/3 is the box, the photo keeps its own shape.
      expect(await fit(cardImage)).toBe("contain");
      expect(await fit(detailImage)).toBe("contain");
    } finally {
      await deleteListing(page.request, listing);
    }

  });

  /*
    The empty box has to look like a decision and not like a failure, so the card
    says what is true instead of showing a broken picture.
  */
  test("a notice without a photo shows a drawn mark, never an emoji", async ({
    page,
  }) => {
    const listing = await seedListing(page, {
      title: uniqueTitle("Patente AB 123 CD"),
      description: "Dominio AB, con una abolladura atrás. No tengo foto.",
      photo: null,
    });

    try {
      await page.goto(`/?q=${encodeURIComponent(listing.title)}`);

      const card = page.getByRole("article").filter({ hasText: listing.title });

      await expect(card.getByText("Sin foto")).toBeVisible();

      // The mark is the same drawn line as every other icon, and it is hidden
      // from a reader because the words beside it carry the meaning.
      const mark = card.locator("svg").first();

      await expect(mark).toHaveAttribute("aria-hidden", "true");
      await expect(card.locator("img")).toHaveCount(0);

      // And it survives to the notice page, where the wording says who chose it.
      await page.goto(listing.path);

      await expect(page.getByText("Esta persona no subió foto")).toBeVisible();
    } finally {
      await deleteAll(page.request, [listing]);
    }
  });

  /*
    A button, not a printed number.

    The value used to be shown as text and the reader was expected to copy it into
    another application. Each kind now opens the application it belongs to, the
    value stays visible underneath so nobody follows a link they cannot see, and a
    notice written before the kind existed is shown as it always was.
  */
  test("revealing a whatsapp contact offers the app instead of a number to retype", async ({
    page,
  }) => {
    const listing = await seedListing(page, {
      title: uniqueTitle("Contacto por whatsapp"),
      description: "Perro marrón perdido en el centro, responde a Rufo.",
      contact: "3415557777",
      contactKind: "WHATSAPP",
    });

    try {
      await page.goto(listing.path);
      await page.getByRole("button", { name: "Ver contacto" }).click();

      const action = page.getByRole("link", { name: "Escribir por WhatsApp" });

      await expect(action).toBeVisible();
      await expect(action).toHaveAttribute("href", "https://wa.me/543415557777");

      // The value stays on screen next to the link.
      await expect(page.getByText("3415557777")).toBeVisible();
    } finally {
      await deleteAll(page.request, [listing]);
    }
  });
