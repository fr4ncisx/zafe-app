import { expect, test, type Page } from "@playwright/test";

import {
  deleteAll,
  deleteListing,
  markResolved,
  publishListing,
  uniqueTitle,
} from "./helpers/listing";

/**
 * These tests walk the private-link lifecycle the way a publisher would: open
 * the link, resolve, then delete. Account-owned notices can also be managed
 * from the publisher's account.
 */
test.describe("private link", () => {
  test("opens with the notice and offers both actions", async ({ page }) => {
    const listing = await publishListing(page, {
      title: uniqueTitle("Guantes de Lana"),
    });

    try {
      await page.goto(`/post/${listing.id}/delete?token=${listing.token}`);

      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        `Tu aviso: ${listing.title}`,
      );
      await expect(page.getByRole("button", { name: "Cerrar aviso" })).toBeVisible();
      await expect(page.getByRole("button", { name: "Borrar aviso" })).toBeVisible();

      // The link back to the notice works.
      await page.getByRole("link", { name: "Volver al aviso" }).click();
      await expect(page).toHaveURL(new RegExp(`${listing.path.replace(/\//g, "\\/")}$`));
    } finally {
      await deleteListing(page.request, listing);
    }
  });

  test("marking as resolved updates the notice and the list", async ({ page }) => {
    const listing = await publishListing(page, {
      title: uniqueTitle("Gafas de sol"),
    });

    try {
      await page.goto(`/post/${listing.id}/delete?token=${listing.token}`);
      await markResolved(page);

      await expect(page.getByText("Marcado como resuelto.")).toBeVisible();
      await expect(page.getByText("Este aviso ya está marcado como resuelto.")).toBeVisible();

      // The notice itself says so, and stops offering the contact.
      await page.goto(listing.path);
      await expect(page.getByText("Resuelto", { exact: true })).toBeVisible();
      await expect(page.getByRole("button", { name: "Ver contacto" })).toHaveCount(0);

      // And it leaves the listing.
      await page.goto(`/?q=${encodeURIComponent(listing.title)}`);
      await expect(page.getByText("Todavía no hay avisos que coincidan")).toBeVisible();

      // The link keeps working, so a resolved notice can still be deleted.
      await page.goto(`/post/${listing.id}/delete?token=${listing.token}`);
      await expect(page.getByRole("button", { name: "Borrar aviso" })).toBeVisible();
    } finally {
      await deleteListing(page.request, listing);
    }
  });

  test("deleting removes the notice for good", async ({ page, request }) => {
    const listing = await publishListing(page, {
      title: uniqueTitle("Bicicleta azul"),
    });

    try {
      await page.goto(listing.path);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(listing.title);

      await page.goto(`/post/${listing.id}/delete?token=${listing.token}`);
      await page.getByRole("button", { name: "Borrar aviso" }).click();
      const confirmation = page.getByRole("alertdialog");
      await expect(confirmation).toBeVisible();
      await confirmation.getByRole("button", { name: "Cancelar" }).click();
      await expect(confirmation).toBeHidden();

      await page.getByRole("button", { name: "Borrar aviso" }).click();
      await expect(confirmation).toBeVisible();
      await confirmation.getByRole("button", { name: "Sí, borrar el aviso" }).click();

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
    } finally {
      await deleteListing(request, listing);
    }
  });

  test("a wrong token is refused with a clear message", async ({ page, request }) => {
    const listing = await publishListing(page, {
      title: uniqueTitle("Llave inglesa"),
    });

    try {
      await page.context().clearCookies();
      await page.goto(`/post/${listing.id}/delete?token=${"a".repeat(43)}`);
      await markResolved(page);

      await expect(page.getByText("El enlace no corresponde a este aviso.")).toBeVisible();

      // Nothing changed.
      const still = await request.get(listing.path);

      expect(still.status()).toBe(200);
      expect(await still.text()).not.toContain("Resuelto");
    } finally {
      await deleteListing(request, listing);
    }
  });

  test("a link without a token points account holders to their notices", async ({ page }) => {
    const listing = await publishListing(page, {
      title: uniqueTitle("Cartel de sucursal"),
    });

    try {
      await page.goto(`/post/${listing.id}/delete`);

      await expect(
        page.getByRole("heading", { name: "Falta el enlace privado" }),
      ).toBeVisible();
      await expect(
        page.getByText(
          "Si publicaste con tu cuenta, podés encontrar el aviso en Mis avisos. Si publicaste sin entrar a tu cuenta, necesitás el enlace privado para marcarlo como resuelto o borrarlo.",
        ),
      ).toBeVisible();
      await expect(page.getByRole("link", { name: "Ir a Mis avisos" })).toHaveAttribute(
        "href",
        "/my-listings",
      );
      await expect(page.getByRole("button", { name: "Cerrar aviso" })).toHaveCount(0);
    } finally {
      await deleteListing(page.request, listing);
    }
  });

  test("the token travels in a header, never in the url of the api", async ({ page }) => {
    const listing = await publishListing(page, {
      title: uniqueTitle("Sobre de documentos"),
    });

    try {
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

      await markResolved(page);
      await expect(page.getByText("Marcado como resuelto.")).toBeVisible();

      const call = calls.find((item) => item.url.includes("/resolved"));

      expect(call).toBeDefined();
      expect(call?.tokenInHeader).toBe(true);
      expect(call?.tokenInUrl).toBe(false);
    } finally {
      await deleteListing(page.request, listing);
    }
  });
  /*
    The counter, and the reason it can be trusted.
   */
  test("the counter only counts the people who said they got it back", async ({
    page,
  }) => {
    const fixtures: Awaited<ReturnType<typeof publishListing>>[] = [];

    try {
      const recovered = await publishListing(page, {
        title: uniqueTitle("Perdido y recuperado"),
        description: "Cartera marrón con un cierre que ya no cierra. La recuperé en el bar.",
      });
      fixtures.push(recovered);

      const gaveUp = await publishListing(page, {
        title: uniqueTitle("Perdido y abandonado"),
        description: "Llavero de cuero con dos llaves. Dejé de buscar después de un mes.",
      });
      fixtures.push(gaveUp);

      await page.goto("/");
      const before = await counterText(page);

      // Both are closed the honest way: the owner says which one it was.
      await page.goto(`/post/${recovered.id}/delete?token=${recovered.token}`);
      await markResolved(page, "RECOVERED");
      await expect(page.getByText("Marcado como resuelto.")).toBeVisible();

      await page.goto(`/post/${gaveUp.id}/delete?token=${gaveUp.token}`);
      await markResolved(page, "GAVE_UP");
      await expect(page.getByText("Marcado como resuelto.")).toBeVisible();

      await page.goto("/");

      const after = await counterText(page);

      // One recovery, one surrender. Counting both would be a nicer number and a
      // lie, which is the whole reason the flow asks.
      expect((after ?? 0) - (before ?? 0)).toBe(1);
    } finally {
      await deleteAll(page.request, fixtures);
    }
  });

  test("hides the recovery count at zero and shows a whole number when present", async ({
    page,
  }) => {
    await page.goto("/");

    const count = await counterText(page);

    if (count !== null) {
      expect(Number.isInteger(count)).toBe(true);
      expect(count).toBeGreaterThan(0);
    }
  });
});

async function counterText(page: Page): Promise<number | null> {
  const line = page.locator("p", { hasText: /avisos? recuperados?/ });

  if ((await line.count()) === 0) {
    return null;
  }

  const accessibleValue = line.locator('span[aria-live="polite"][aria-atomic="true"]');
  const text = await accessibleValue.textContent();
  const digits = text?.replace(/\D/gu, "");
  return digits ? Number.parseInt(digits, 10) : null;
}
