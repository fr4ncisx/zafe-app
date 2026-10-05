import { expect, test } from "@playwright/test";

import { deleteListing, publishListing, uniqueTitle } from "./helpers/listing";

/**
 * The private link is the only way to manage a notice, because the project has
 * no accounts. These tests walk it the way a publisher would: open the link,
 * resolve, then delete.
 */
test.describe("private link", () => {
  test("opens with the notice and offers both actions", async ({ page }) => {
    const listing = await publishListing(page, {
      title: uniqueTitle("Guantes de Lana"),
    });

    await page.goto(`/post/${listing.id}/delete?token=${listing.token}`);

    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      `Tu aviso: ${listing.title}`,
    );
    await expect(page.getByRole("button", { name: "Marcar como resuelto" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Sí, borrar el aviso" })).toBeVisible();

    // The link back to the notice works.
    await page.getByRole("link", { name: "Volver al aviso" }).click();
    await expect(page).toHaveURL(new RegExp(`${listing.path.replace(/\//g, "\\/")}$`));

    await deleteListing(page.request, listing);
  });

  test("marking as resolved updates the notice and the list", async ({ page }) => {
    const listing = await publishListing(page, {
      title: uniqueTitle("Gafas de sol"),
    });

    await page.goto(`/post/${listing.id}/delete?token=${listing.token}`);
    await page.getByRole("button", { name: "Marcar como resuelto" }).click();

    await expect(page.getByText("Marcado como resuelto.")).toBeVisible();
    await expect(page.getByText("Este aviso ya está marcado como resuelto.")).toBeVisible();

    // The notice itself says so, and stops offering the contact.
    await page.goto(listing.path);
    await expect(page.getByText("Este aviso ya fue resuelto")).toBeVisible();
    await expect(page.getByRole("button", { name: "Ver contacto" })).toHaveCount(0);

    // And it leaves the listing.
    await page.goto(`/?q=${encodeURIComponent(listing.title)}`);
    await expect(page.getByText("Todavía no hay avisos que coincidan")).toBeVisible();

    // The link keeps working, so a resolved notice can still be deleted.
    await page.goto(`/post/${listing.id}/delete?token=${listing.token}`);
    await expect(page.getByRole("button", { name: "Sí, borrar el aviso" })).toBeVisible();

    await deleteListing(page.request, listing);
  });

  test("deleting removes the notice for good", async ({ page, request }) => {
    const listing = await publishListing(page, {
      title: uniqueTitle("Bicicleta azul"),
    });

    await page.goto(listing.path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(listing.title);

    await page.goto(`/post/${listing.id}/delete?token=${listing.token}`);
    await page.getByRole("button", { name: "Sí, borrar el aviso" }).click();

    // It goes back to the list.
    await expect(page).toHaveURL(/\/$/);

    const gone = await request.get(listing.path);
    expect(gone.status()).toBe(404);

    await page.goto(listing.path);
    await expect(
      page.getByRole("heading", { name: "No encontramos esta página" }),
    ).toBeVisible();

    // The private link says there is nothing left to manage.
    await page.goto(`/post/${listing.id}/delete?token=${listing.token}`);
    await expect(page.getByRole("heading", { name: "Este aviso ya no existe" })).toBeVisible();
  });

  test("a wrong token is refused with a clear message", async ({ page, request }) => {
    const listing = await publishListing(page, {
      title: uniqueTitle("Llave inglesa"),
    });

    await page.goto(`/post/${listing.id}/delete?token=${"a".repeat(43)}`);
    await page.getByRole("button", { name: "Marcar como resuelto" }).click();

    await expect(page.getByText("El enlace no corresponde a este aviso.")).toBeVisible();

    // Nothing changed.
    const still = await request.get(listing.path);

    expect(still.status()).toBe(200);
    expect(await still.text()).not.toContain("Resuelto");

    await deleteListing(request, listing);
  });

  test("a link without a token explains that there are no accounts", async ({ page }) => {
    const listing = await publishListing(page, {
      title: uniqueTitle("Cartel de sucursal"),
    });

    await page.goto(`/post/${listing.id}/delete`);

    await expect(
      page.getByRole("heading", { name: "Falta el enlace privado" }),
    ).toBeVisible();
    await expect(
      page.getByText("Si lo perdiste no hay forma de borrar ni de resolver el aviso"),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Marcar como resuelto" })).toHaveCount(0);

    await deleteListing(page.request, listing);
  });

  test("the token travels in a header, never in the url of the api", async ({ page }) => {
    const listing = await publishListing(page, {
      title: uniqueTitle("Sobre de documentos"),
    });

    await page.goto(`/post/${listing.id}/delete?token=${listing.token}`);

    const calls: { method: string; url: string; tokenInHeader: boolean; tokenInUrl: boolean }[] =
      [];

    page.on("request", (request) => {
      if (!request.url().includes("/api/")) {
        return;
      }

      const header = request.headers()["x-delete-token"];
      const url = new URL(request.url());

      calls.push({
        method: request.method(),
        url: url.pathname,
        tokenInHeader: header === listing.token,
        tokenInUrl: url.search.includes(listing.token),
      });
    });

    await page.getByRole("button", { name: "Marcar como resuelto" }).click();
    await expect(page.getByText("Marcado como resuelto.")).toBeVisible();

    const call = calls.find((item) => item.url.includes("/resolved"));

    expect(call).toBeDefined();
    expect(call?.tokenInHeader).toBe(true);
    expect(call?.tokenInUrl).toBe(false);

    await deleteListing(page.request, listing);
  });
});
