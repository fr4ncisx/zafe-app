import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { writeSessionState } from "./helpers/auth";
import {
  PHOTO_FIXTURE,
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
const visitorState = join(tmpdir(), `zafe-e2e-visitor-${randomUUID()}.json`);

test.beforeAll(async ({ browser }) => {
  const port = Number(process.env.E2E_PORT ?? 3100);
  await writeSessionState(visitorState, `visitor-${randomUUID()}@zafe.test`);

  const context = await browser.newContext({
    baseURL: `http://127.0.0.1:${port}`,
    storageState: "tests/.auth/user.json",
  });

  try {
    const page = await context.newPage();

    listing = await publishListing(page, {
      title: uniqueTitle("Llave con llavero dewood"),
      description:
        "La perdi el viernes a la tarde. Tiene un llavero de madera con las iniciales M y A.",
      contact: "3415557777",
      contactKind: "WHATSAPP",
      photo: PHOTO_FIXTURE,
    });
  } finally {
    await context.close();
  }
});

test.afterAll(async ({ request }) => {
  if (listing) {
    await deleteListing(request, listing);
  }

  await rm(visitorState, { force: true });
});

test("shows the whole notice and where to look", async ({ page }) => {
  await blockMapTiles(page);
  await page.context().clearCookies();
  await page.goto(listing.path);

  await expect(page.getByRole("heading", { level: 1 })).toHaveText(listing.title);
  await expect(page.getByText("Perdido", { exact: true })).toBeVisible();

  const etiquetas = page.getByRole("list", { name: "Etiquetas del aviso" });
  await expect(etiquetas).toBeVisible();
  expect(await etiquetas.getByRole("listitem").count()).toBeGreaterThan(1);
  await expect(page.getByText(/recién publicado|hace/)).toBeVisible();

  // The photo is a real image with an accessible name.
  const photo = page.getByRole("img", { name: listing.title }).first();
  await expect(photo).toBeVisible();

  // The map renders in the story modal when opened.
  await page.getByRole("button", { name: "Mapa" }).click();
  await expect(mapContainer(page)).toBeVisible();
  await expect(page.getByText("OpenStreetMap")).toBeVisible();
});

test("the origin and optimizer send the configured cache lifetime for a new photo", async ({ request }) => {
  expect(listing.photoUrl).toBeTruthy();
  const photoUrl = listing.photoUrl!;
  const direct = await request.get(photoUrl);
  expect(direct.ok()).toBe(true);
  expect(direct.headers()["cache-control"]).toContain("max-age=3600");

  const query = new URLSearchParams({ url: photoUrl, w: "640", q: "75" });
  const optimized = await request.get(`/_next/image?${query}`);
  expect(optimized.ok()).toBe(true);
  expect(optimized.headers()["cache-control"]).toContain("max-age=3600");
});

test("the contact stays hidden until it is asked for", async ({ browser }) => {
  const port = Number(process.env.E2E_PORT ?? 3100);
  const context = await browser.newContext({
    baseURL: `http://127.0.0.1:${port}`,
    storageState: visitorState,
    permissions: ["clipboard-read", "clipboard-write"],
  });

  try {
    const page = await context.newPage();
    await page.goto(listing.path);

    const reveal = page.getByRole("button", { name: "Ver contacto" });
    await expect(reveal).toBeVisible();

    // Not in the html before the click.
    expect(await page.content()).not.toContain("3415557777");

    await reveal.click();

    await expect(page.getByText("3415557777")).toBeVisible();

    await page.getByRole("button", { name: "Copiar contacto" }).click();
    await expect(page.getByText("Contacto copiado.", { exact: true })).toBeVisible();

    const clipboard = await page.evaluate(() => navigator.clipboard.readText());
    expect(clipboard).toBe("3415557777");

    await page.evaluate(() => {
      Object.defineProperty(navigator.clipboard, "writeText", {
        value: () => Promise.reject(new DOMException("Clipboard denied", "NotAllowedError")),
      });
    });
    await page.getByRole("button", { name: "Copiar contacto" }).click();
    await expect(page.getByText(/No pudimos copiar el contacto/)).toBeVisible();
    await expect(page.getByText("3415557777", { exact: true })).toHaveCSS("user-select", "text");
  } finally {
    await context.close();
  }
});

test("the contact is not in the server response", async ({ page }) => {
  await page.context().clearCookies();
  const response = await page.request.get(listing.path);

  expect(response.status()).toBe(200);
  expect(await response.text()).not.toContain("3415557777");
});

test("share copies the canonical link", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await context.clearCookies();
  await page.goto(listing.path);

  await page.getByRole("button", { name: "Compartir" }).click();

  await expect(page.getByText("Link copiado.")).toBeVisible();

  const clipboard = await page.evaluate(() => navigator.clipboard.readText());
  expect(clipboard).toContain(`/post/${listing.id}/`);
});

test("a wrong slug is redirected to the canonical url", async ({ page }) => {
  await page.context().clearCookies();
  const wrong = `/post/${listing.id}/slug-incorrecto`;

  const redirect = await page.request.get(wrong, { maxRedirects: 0 });

  expect(redirect.status()).toBe(307);
  expect(redirect.headers().location).toBe(listing.path);

  await page.goto(wrong);
  await expect(page).toHaveURL(new RegExp(`${listing.path.replace(/\//g, "\\/")}$`));
});

test("an unknown id answers 404 with the search form", async ({ page }) => {
  await page.context().clearCookies();
  const id = crypto.randomUUID();

  const response = await page.request.get(`/post/${id}/cualquier-cosa`);

  expect(response.status()).toBe(404);

  await page.goto(`/post/${id}/cualquier-cosa`);

  await expect(
    page.getByRole("heading", { name: "No encontramos esta página" }),
  ).toBeVisible();
  await expect(page.getByPlaceholder("Buscar objeto, mascota o zona")).toBeVisible();

  await page.getByRole("link", { name: "Avisos de cosas perdidas" }).click();
  await expect(page).toHaveURL(/\/$/);
});

test("a malformed id answers 404 without touching the database", async ({ page }) => {
  await page.context().clearCookies();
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

  try {
    const marked = await request.patch(`/api/posts/${resolved.id}/resolved`, {
      headers: { "x-delete-token": resolved.token },
      data: { reason: "RECOVERED" },
    });

    expect(marked.status()).toBe(200);
    const ownerView = await page.request.get(resolved.path);
    expect(ownerView.ok()).toBe(true);
    expect(await ownerView.text()).not.toContain(resolved.contact);

    await page.context().clearCookies();
    await page.goto(resolved.path);

    await expect(page.getByText("Resuelto", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Ver contacto" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Compartir" })).toBeVisible();
  } finally {
    await deleteListing(request, resolved);
  }
});

test("a visitor with an already-open notice cannot reveal the contact after resolution", async ({ browser, page }) => {
  const openNotice = await publishListing(page, { title: uniqueTitle("Aviso que se acaba de resolver") });
  const port = Number(process.env.E2E_PORT ?? 3100);
  const visitor = await browser.newContext({
    baseURL: `http://127.0.0.1:${port}`,
    storageState: visitorState,
  });
  try {
    const viewed = await visitor.newPage();
    await viewed.goto(openNotice.path);
    const button = viewed.getByRole("button", { name: "Ver contacto" });
    await expect(button).toBeVisible();

    const resolved = await page.request.patch(`/api/posts/${openNotice.id}/resolved`, {
      data: { reason: "RECOVERED" },
    });
    expect(resolved.ok()).toBe(true);

    const response = viewed.waitForResponse((result) => new URL(result.url()).pathname === `/api/contact/${openNotice.id}`);
    await button.click();
    expect((await response).status()).toBe(404);
    await expect(viewed.getByText("El contacto de este aviso ya no está disponible.")).toBeVisible();
  } finally {
    await visitor.close();
    await deleteListing(page.request, openNotice);
  }
});

test("a card in the list leads to its notice", async ({ page }) => {
  await page.context().clearCookies();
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
  test("the photo is framed as cover on the card and contain on the detail notice", async ({
    page,
  }) => {
    const listing = await publishListing(page, {
      title: uniqueTitle("Mochila con un parche"),
      description: "Mochila azul marino con un parche bordado y una Correa rota.",
      photo: PHOTO_FIXTURE,
    });

    try {
      const fit = async (locator: import("@playwright/test").Locator) =>
        locator.evaluate((node) => getComputedStyle(node).objectFit);

      await page.goto("/");

      const cardImage = page.getByRole("article").filter({ hasText: listing.title }).locator("img");
      expect(await fit(cardImage)).toBe("cover");

      await page.context().clearCookies();
      await page.goto(listing.path);

      const detailImage = page.getByRole("img", { name: listing.title }).first();
      expect(await fit(detailImage)).toBe("contain");
    } finally {
      await deleteListing(page.request, listing);
    }
  });

  test("a notice without a photo shows a drawn mark, never an emoji", async ({
    page,
  }) => {
    const listing = await seedListing(page, {
      title: uniqueTitle("Patente AB 123 CD"),
      description: "Dominio AB, con una abolladura atrás. No tengo foto.",
      photo: null,
    });

    try {
      await page.context().clearCookies();
      await page.goto(`/?q=${encodeURIComponent(listing.title)}`);

      const card = page.getByRole("article").filter({ hasText: listing.title });

      await expect(card.getByText("Sin foto")).toBeVisible();

      const mark = card.locator("svg").first();

      await expect(mark).toHaveAttribute("aria-hidden", "true");
      await expect(card.locator("img")).toHaveCount(0);

      await page.goto(listing.path);

      await expect(page.getByText("Sin foto")).toBeVisible();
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
    browser,
    page,
  }) => {
    const listing = await seedListing(page, {
      title: uniqueTitle("Contacto por whatsapp"),
      description: "Perro marrón perdido en el centro, responde a Rufo.",
      contact: "3415557777",
      contactKind: "WHATSAPP",
    });

    try {
      const port = Number(process.env.E2E_PORT ?? 3100);
      const context = await browser.newContext({
        baseURL: `http://127.0.0.1:${port}`,
        storageState: visitorState,
      });

      try {
        const visitor = await context.newPage();
        await visitor.goto(listing.path);
        await visitor.getByRole("button", { name: "Ver contacto" }).click();

        const action = visitor.getByRole("link", { name: "Escribir por WhatsApp" });

        await expect(action).toBeVisible();
        await expect(action).toHaveAttribute("href", "https://wa.me/543415557777");

        // The value stays on screen next to the link.
        await expect(visitor.getByText("3415557777")).toBeVisible();
      } finally {
        await context.close();
      }
    } finally {
      await deleteAll(page.request, [listing]);
    }
  });
