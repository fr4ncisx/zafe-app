import { expect, test, type Route } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fillPublishForm, PHOTO_FIXTURE } from "./helpers/listing";

test.describe("sensitive photo review", () => {
  test("lets the author continue without the photo while moderation is pending", async ({ page }) => {
    await page.route("**/api/uploads/analyze", (route) => route.fulfill({
      status: 202, json: { decision: "review", reviewId: "test-review", expiresAt: "2099-01-01T00:00:00Z" },
    }));
    await page.route("**/api/uploads/reviews/test-review", (route) => route.fulfill({
      json: { status: "PENDING" },
    }));

    await fillPublishForm(page, {
      title: "Documento pendiente de revisión",
      description: "Documento ficticio, sin datos reales.",
      contact: "3415550100",
    });
    await page.getByLabel("Foto", { exact: true }).setInputFiles(PHOTO_FIXTURE);
    await expect(page.getByText(/Si publicás ahora, el aviso saldrá sin foto/)).toBeVisible();
    const review = page.getByRole("button", { name: "Consultar revisión" });
    await review.click();
    await expect(page.getByRole("status").filter({ hasText: "La foto sigue en revisión." })).toBeVisible();
    await expect(review).toBeFocused();
    await expect(page.getByRole("button", { name: "Publicar aviso", exact: true })).toBeEnabled();
    await expect(page.getByRole("button", { name: "Usar esta foto" })).toHaveCount(0);
  });
  test("restores an expired draft without the photo and can still publish it", async ({ page }) => {
    const draft = {
      title: "Valija del borrador vencido",
      description: "Una valija de prueba que todavía se puede publicar.",
      locationLabel: "Centro de Santa Fe",
      locationConfirmed: true,
      location: { kind: "POINT", lat: -31.6333, lng: -60.7 },
      type: "LOST",
      contact: "3415550100",
      contactKind: "WHATSAPP",
      step: 3,
      photo: { key: "expired.webp", contentType: "image/webp", receipt: "expired", expiresAt: "2000-01-01T00:00:00.000Z" },
    };
    await page.addInitScript((fixture) => {
      if (location.pathname === "/publish") {
        localStorage.setItem("zafe_publish_draft", JSON.stringify(fixture));
      }
    }, draft);

    await page.goto("/publish");
    await page.getByRole("button", { name: "Continuar mi aviso" }).click();
    await expect(page.getByRole("status").filter({ hasText: "La foto del borrador venció." })).toBeVisible();
    await expect(page.getByText("Foto revisada y lista para publicar.")).toHaveCount(0);
    const posted = page.waitForResponse((response) =>
      new URL(response.url()).pathname === "/api/posts" && response.request().method() === "POST");
    await page.getByRole("button", { name: "Publicar aviso", exact: true }).click();
    const response = await posted;
    expect(response.status()).toBe(201);
    const listing = (await response.json()) as { id: string; path: string; photoUrl: string | null };
    try {
      expect(response.request().postDataJSON()).toMatchObject({
        title: draft.title, description: draft.description, contact: draft.contact,
      });
      expect(listing.photoUrl).toBeNull();
      await expect(page.getByRole("heading", { name: "Tu aviso ya está publicado" })).toBeVisible();
    } finally {
      const cleanup = await page.request.delete(`/api/posts/${listing.id}`);
      expect(cleanup.ok()).toBe(true);
    }
  });
  test("shows real analysis progress and requires confirmation with editable masks", async ({ page }, testInfo) => {
    let pending: Route | undefined;
    const image = (await readFile(PHOTO_FIXTURE)).toString("base64");
    await page.route("**/api/uploads/analyze", (route) => { pending = route; });
    await page.route("**/api/uploads/finalize", async (route) => {
      const body = route.request().postDataJSON();
      expect(body.boxes).toHaveLength(1);
      expect(body.boxes[0].width).toBe(120);
      await route.fulfill({ json: { key: "reviewed.webp", contentType: "image/webp", receipt: "final", image } });
    });
    await fillPublishForm(page, { title: "Documento ficticio", description: "Documento de prueba sin datos reales", contact: "3415550100" });
    await page.getByLabel("Foto", { exact: true }).setInputFiles(PHOTO_FIXTURE);
    await expect(page.getByText("Revisando datos sensibles…", { exact: true })).toBeVisible();
    await expect(page.locator(".photo-review-sweep")).toHaveCSS("animation-name", "photo-review-sweep");
    await page.screenshot({ path: path.join(tmpdir(), `zafe-photo-analysis-${testInfo.project.name}.png`), fullPage: true });
    await expect(page.getByRole("button", { name: "Publicar aviso", exact: true })).toBeDisabled();
    await expect.poll(() => Boolean(pending)).toBe(true);
    await pending!.fulfill({ json: { image, receipt: "analysis", width: 800, height: 500, redactionCount: 2 } });
    await page.getByRole("button", { name: "Tapar otro dato" }).click();
    await page.getByText("Ajustes precisos de los bloques", { exact: true }).click();
    await page.getByRole("spinbutton", { name: "Ancho", exact: true }).fill("120");
    await expect(page.locator('svg[aria-label="Vista previa de la foto censurada"] rect')).toHaveCount(1);
    await page.locator('svg[aria-label="Vista previa de la foto censurada"]').scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(tmpdir(), `zafe-photo-review-${testInfo.project.name}.png`), fullPage: true });
    await page.getByRole("button", { name: "Usar esta foto" }).click();
    await expect(page.getByText("Foto revisada y lista para publicar.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Publicar aviso", exact: true })).toBeEnabled();
  });

  test("supports reduced motion, retry and undo without exposing an unreviewed photo", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    let attempt = 0;
    let pending: Route | undefined;
    const image = (await readFile(PHOTO_FIXTURE)).toString("base64");
    await page.route("**/api/uploads/analyze", async (route) => {
      attempt++;
      if (attempt === 1) await route.fulfill({ status: 503, json: { detail: "No pudimos revisar esta foto. Probá de nuevo o elegí otra." } });
      else pending = route;
    });
    await fillPublishForm(page, { title: "Tarjeta ficticia", description: "Tarjeta de prueba sin datos reales", contact: "3415550100" });
    await page.getByLabel("Foto", { exact: true }).setInputFiles(PHOTO_FIXTURE);
    await expect(page.getByRole("alert").filter({ hasText: "No pudimos revisar" })).toBeVisible();
    await page.getByRole("button", { name: "Reintentar revisión" }).click();
    await expect(page.locator(".photo-review-sweep")).toHaveCSS("animation-name", "none");
    await expect.poll(() => Boolean(pending)).toBe(true);
    await pending!.fulfill({ json: { image, receipt: "analysis", width: 800, height: 500, redactionCount: 0 } });
    await expect(page.getByText("No detectamos datos sensibles. Revisá la foto antes de continuar.")).toBeVisible();
    await page.getByRole("button", { name: "Tapar otro dato" }).click();
    await page.getByRole("button", { name: "Deshacer último bloque" }).click();
    await expect(page.getByRole("spinbutton")).toHaveCount(0);
    const canvas = page.locator('svg[aria-label="Vista previa de la foto censurada"]');
    await canvas.scrollIntoViewIfNeeded();
    const bounds = (await canvas.boundingBox())!;
    await page.mouse.move(bounds.x + bounds.width * 0.2, bounds.y + bounds.height * 0.3);
    await page.mouse.down();
    await page.mouse.move(bounds.x + bounds.width * 0.6, bounds.y + bounds.height * 0.6);
    await page.mouse.up();
    await expect(canvas.locator("rect")).toHaveCount(1);
    await page.getByRole("button", { name: "Quitar foto" }).click();
    await expect(page.getByRole("button", { name: "Usar esta foto" })).toHaveCount(0);
  });

  test("cancels a removed photo and ignores a late response", async ({ page }) => {
    let pending: Route | undefined;
    await page.route("**/api/uploads/analyze", (route) => { pending = route; });
    await fillPublishForm(page, { title: "Foto cancelada", description: "Prueba de cancelación", contact: "3415550100" });
    await page.getByLabel("Foto", { exact: true }).setInputFiles(PHOTO_FIXTURE);
    await expect(page.getByText("Revisando datos sensibles…", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Quitar foto" }).click();
    if (pending) await pending.fulfill({ json: { image: "", receipt: "stale", width: 1, height: 1, redactionCount: 0 } }).catch(() => {});
    await expect(page.getByRole("button", { name: "Usar esta foto" })).toHaveCount(0);
    await expect(page.getByText("Revisando datos sensibles…", { exact: true })).toHaveCount(0);
  });
});
