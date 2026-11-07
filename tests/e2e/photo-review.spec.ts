import { expect, test, type Route } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fillPublishForm, PHOTO_FIXTURE } from "./helpers/listing";

test.describe("sensitive photo review", () => {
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
