import { expect, test, type Locator, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { fillPublishForm, PHOTO_FIXTURE, TEXT_FIXTURE, seedListing, deleteListing } from "./helpers/listing";

async function expectUnclipped(control: Locator) {
  await control.scrollIntoViewIfNeeded();
  const clipped = await control.evaluate((node) => {
    const bounds = node.getBoundingClientRect();
    for (let parent = node.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
      const style = getComputedStyle(parent);
      const rect = parent.getBoundingClientRect();
      if (["hidden", "auto", "scroll", "clip"].includes(style.overflowY) && (bounds.top < rect.top - 1 || bounds.bottom > rect.bottom + 1)) return true;
    }
    return false;
  });
  expect(clipped).toBe(false);
}

async function expectInside(control: Locator, container: Locator) {
  const bounds = (await control.boundingBox())!;
  const frame = (await container.boundingBox())!;
  expect(bounds.y).toBeGreaterThanOrEqual(frame.y);
  expect(bounds.y + bounds.height).toBeLessThanOrEqual(frame.y + frame.height + 1);
}

async function reviewFixture(page: Page) {
  const image = (await readFile(PHOTO_FIXTURE)).toString("base64");
  await page.route("**/api/uploads/analyze", (route) => route.fulfill({ json: { image, receipt: "review", width: 800, height: 500, redactionCount: 0 } }));
  await page.route("**/api/uploads/finalize", (route) => route.fulfill({ json: { key: "reviewed.webp", contentType: "image/webp", receipt: "final", image } }));
  await fillPublishForm(page, { title: "Mochila de prueba visual", description: "Prueba del editor de fotos", contact: "3415550100" });
  await page.getByLabel("Foto", { exact: true }).setInputFiles(PHOTO_FIXTURE);
  await expect(page.getByRole("button", { name: "Usar esta foto", exact: true })).toBeVisible();
}

test.describe("layout and recovery consistency", () => {
  test("the description remains completely reachable in a short viewport", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto("/publish");
    await expectUnclipped(page.getByLabel("Descripción y detalles", { exact: false }));
  });

  test("all documentation categories fit without horizontal scrolling", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto("/docs");
    const categories = page.getByRole("group", { name: "Filtrar por categoría" });
    expect(await categories.evaluate((node) => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
  });

  test("a resolved notice badge does not overlap the brand", async ({ page }) => {
    const listing = await seedListing(page, { title: "Aviso resuelto de prueba" });
    try {
      expect((await page.request.patch(`/api/posts/${listing.id}/resolved`, { headers: { "x-delete-token": listing.token }, data: { reason: "RECOVERED" } })).ok()).toBe(true);
      await page.setViewportSize({ width: 320, height: 568 });
      await page.goto(listing.path);
      const brand = (await page.getByRole("link", { name: "Ir al inicio", exact: true }).boundingBox())!;
      const badge = (await page.getByText("Resuelto", { exact: true }).boundingBox())!;
      const overlap = Math.max(0, Math.min(brand.x + brand.width, badge.x + badge.width) - Math.max(brand.x, badge.x)) * Math.max(0, Math.min(brand.y + brand.height, badge.y + badge.height) - Math.max(brand.y, badge.y));
      expect(overlap).toBe(0);
    } finally { await deleteListing(page.request, listing); }
  });

  test("an invalid replacement preserves the confirmed photo", async ({ page }) => {
    await reviewFixture(page);
    await page.getByRole("button", { name: "Usar esta foto", exact: true }).click();
    await expect(page.getByText("Foto revisada y lista para publicar.")).toBeVisible();
    await page.getByLabel("Foto", { exact: true }).setInputFiles(TEXT_FIXTURE);
    await expect(page.getByRole("alert").filter({ hasText: "Elegí una foto" })).toBeVisible();
    await expect(page.getByText("Foto revisada y lista para publicar.")).toBeVisible();
    await expect(page.getByRole("img", { name: "Foto revisada y lista para publicar", exact: true })).toBeVisible();
  });

  test("manual masks have a visible editing boundary on light photos", async ({ page }) => {
    await reviewFixture(page);
    await page.getByRole("button", { name: "Tapar otro dato", exact: true }).click();
    const mask = page.locator('svg[aria-label="Vista previa de la foto censurada"] rect').first();
    expect(await mask.evaluate((node) => { const style = getComputedStyle(node); return style.stroke !== "none" && parseFloat(style.strokeWidth) > 0; })).toBe(true);
  });

  test("Escape resumes a draft without deleting its contents", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("zafe_publish_draft", JSON.stringify({ title: "Mochila guardada", description: "Contenido que no debe perderse", step: 1, updatedAt: Date.now() })));
    await page.goto("/publish");
    const dialog = page.getByRole("dialog", { name: "¿Querés continuar tu aviso?" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText("Aviso perdido", { exact: true })).toBeVisible();
    await expectInside(dialog.getByRole("button", { name: "Empezar de cero" }), dialog);
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(page.getByLabel("Título del aviso", { exact: false })).toHaveValue("Mochila guardada");
  });

  test("draft choices stay inside the modal when navigating with the keyboard", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("zafe_publish_draft", JSON.stringify({ title: "Aviso guardado", step: 1, updatedAt: Date.now() })));
    await page.setViewportSize({ width: 320, height: 400 });
    await page.goto("/publish");
    const dialog = page.getByRole("dialog", { name: "¿Querés continuar tu aviso?" });
    await expect(dialog).toBeVisible();
    await expectInside(dialog.getByRole("button", { name: "Empezar de cero" }), dialog);
    await dialog.getByRole("button", { name: "Empezar de cero" }).focus();
    await page.keyboard.press("Tab");
    expect(await dialog.evaluate((node) => node.contains(document.activeElement))).toBe(true);
    await expectUnclipped(dialog.getByRole("button", { name: "Continuar mi aviso" }));
  });

  test("a clipboard error explains how to recover", async ({ page }) => {
    const listing = await seedListing(page, { title: "Aviso para copiar" });
    try {
      await page.goto("/published");
      await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async () => { throw new Error("blocked"); } } }));
      await page.getByRole("button", { name: "Copiar enlace privado" }).click();
      await expect(page.getByRole("alert").filter({ hasText: "No pudimos copiar" })).toBeVisible();
    } finally { await deleteListing(page.request, listing); }
  });

  test("technical photo errors do not claim a content strike", async ({ page }) => {
    await page.route("**/api/posts", route => route.fulfill({ status: 400, json: { detail: "La revisión de la foto venció. Volvé a revisarla.", errors: { photoKey: ["La revisión de la foto venció. Volvé a revisarla."] } } }));
    await fillPublishForm(page, { title: "Aviso de revisión vencida", description: "Prueba de recuperación sin infracción", contact: "3415550100" });
    await page.setViewportSize({ width: 320, height: 400 });
    await page.getByRole("button", { name: "Publicar aviso", exact: true }).click();
    const dialog = page.getByRole("alertdialog", { name: "No pudimos continuar", exact: true });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText(/intento|infracción|6 horas/i)).toHaveCount(0);
    await expectUnclipped(dialog.getByRole("button", { name: "Entendido", exact: true }));
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
  });

  test("the sign-in action is fully visible in a short viewport", async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 320, height: 400 }, baseURL: "http://127.0.0.1:3100", storageState: { cookies: [], origins: [] } });
    try {
      const page = await context.newPage();
      await page.goto("/my-listings");
      await page.getByRole("banner").getByRole("button", { name: "Entrar", exact: true }).click();
      const dialog = page.getByRole("dialog", { name: "Entrá a tu cuenta", exact: true });
      await expectInside(dialog.getByRole("button", { name: "Recibir el enlace", exact: true }), dialog);
      await expectInside(dialog.getByRole("button", { name: "Continuar con Google", exact: true }), dialog);
    } finally { await context.close(); }
  });

  test("a confirmation URL without a pending publication does not claim success", async ({ page }) => {
    await page.goto("/published");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Encontrá tus avisos");
    await expect(page.getByRole("link", { name: "Ver mis avisos", exact: true })).toHaveAttribute("href", "/my-listings");
  });
});
