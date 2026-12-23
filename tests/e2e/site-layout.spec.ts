import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import sharp from "sharp";
import { PHOTO_FIXTURE, blockMapTiles, deleteListing, seedListing, type PublishedListing } from "./helpers/listing";

let notices: PublishedListing[] = [];

test.beforeAll(async ({ browser }) => {
  const context = await browser.newContext({ storageState: "tests/.auth/user.json", baseURL: "http://127.0.0.1:3100" });
  const page = await context.newPage();
  notices = [
    await seedListing(page, { title: "Mochila de revisión adaptable", photo: PHOTO_FIXTURE }),
    await seedListing(page, { title: "Llaves de revisión adaptable", type: "FOUND", photo: PHOTO_FIXTURE }),
    await seedListing(page, { title: "Cuaderno de revisión adaptable" }),
  ];
  expect((await page.request.patch(`/api/posts/${notices[2].id}/resolved`, { data: { reason: "RECOVERED" }, headers: { "x-delete-token": notices[2].token } })).ok()).toBe(true);
  await context.close();
});

test.afterAll(async ({ request }) => { for (const notice of notices) await deleteListing(request, notice); });

for (const [width, height] of [[320, 568], [393, 727], [640, 800], [768, 1024], [844, 390], [1024, 768], [1280, 720], [1440, 900]]) {
  test(`public and member views fit at ${width} by ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await blockMapTiles(page);
    const routes = ["/", "/posts/found", "/?q=sincoincidenciasficticias", "/map", "/publish", "/published", ...notices.map((notice) => notice.path), `/post/${notices[0].id}/delete`, `/post/${notices[0].id}/delete?token=${notices[0].token}`, "/my-listings", "/privacy", "/terms", "/docs", "/pagina-inexistente"];
    for (const route of routes) {
      await page.goto(route);
      await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
      await page.evaluate(() => document.fonts.ready);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    }
  });
}

test("story dialogs keep keyboard focus inside and return it to the action", async ({ page }) => {
  await page.goto(notices[0].path);
  const action = page.getByRole("button", { name: "Mapa", exact: true });
  await action.click();
  const dialog = page.getByRole("dialog", { name: "Dónde buscarlo", exact: true });
  await expect(dialog).toBeVisible();
  for (let count = 0; count < 12; count++) {
    await page.keyboard.press("Tab");
    expect(await dialog.evaluate((node) => node.contains(document.activeElement))).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(action).toBeFocused();
});

test("documentation sends a selected image as a binary request", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/docs");
  await page.getByRole("button").filter({ hasText: "/api/uploads/analyze" }).click();
  const image = await readFile(PHOTO_FIXTURE);
  let received = false;
  await page.route("**/api/uploads/analyze", async (route) => {
    expect(route.request().headers()["content-type"]).toBe("image/jpeg");
    expect(route.request().postDataBuffer()).toEqual(image);
    received = true;
    await route.fulfill({ json: { reviewed: true } });
  });
  const card = page.locator("article").filter({ has: page.getByRole("button").filter({ hasText: "/api/uploads/analyze" }) });
  await card.getByLabel("Imagen para POST /api/uploads/analyze", { exact: true }).setInputFiles(PHOTO_FIXTURE);
  await card.getByRole("button", { name: "Probar endpoint en vivo" }).click();
  await expect.poll(() => received).toBe(true);
  await expect(card.getByRole("status")).toContainText("200");
  const response = card.getByRole("region", { name: "Respuesta del endpoint", exact: true });
  await response.focus();
  await expect(response).toBeFocused();
});

async function contrast(page: Page, text: string, pseudo?: string) {
  const target = pseudo ? page.getByPlaceholder(text, { exact: true }).first() : page.getByText(text, { exact: true }).first();
  return target.evaluate((node, pseudo) => {
    const canvas = document.createElement("canvas"); canvas.width = 1; canvas.height = 1;
    const context = canvas.getContext("2d")!;
    context.fillStyle = "white"; context.fillRect(0, 0, 1, 1);
    const ancestors: Element[] = [];
    for (let item: Element | null = node; item; item = item.parentElement) ancestors.unshift(item);
    for (const item of ancestors) { context.fillStyle = getComputedStyle(item).backgroundColor; context.fillRect(0, 0, 1, 1); }
    const background = context.getImageData(0, 0, 1, 1).data;
    context.fillStyle = getComputedStyle(node, pseudo).color; context.fillRect(0, 0, 1, 1);
    const foreground = context.getImageData(0, 0, 1, 1).data;
    const luminance = (rgb: Uint8ClampedArray) => { const values = [...rgb].slice(0, 3).map(value => { const channel = value / 255; return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4; }); return values[0] * 0.2126 + values[1] * 0.7152 + values[2] * 0.0722; };
    const a = luminance(background), b = luminance(foreground);
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  }, pseudo);
}

test("small footer text, placeholders and method badges meet text contrast", async ({ page }) => {
  await page.goto("/");
  expect(await contrast(page, "Buscar objeto, mascota o zona", "::placeholder")).toBeGreaterThanOrEqual(4.5);
  await page.goto("/terms");
  expect(await contrast(page, "Hecho en Santa Fe")).toBeGreaterThanOrEqual(4.5);
  await page.goto("/docs");
  expect(await contrast(page, "post")).toBeGreaterThanOrEqual(4.5);
  expect(await contrast(page, "patch")).toBeGreaterThanOrEqual(4.5);
});

test("featured notices only advance on request and have usable click targets", async ({ page }) => {
  await page.clock.install();
  await page.goto("/");
  const controls = page.getByRole("group", { name: "Selector de destacados" }).getByRole("button");
  await expect(controls.first()).toBeVisible();
  for (const control of await controls.all()) { const bounds = (await control.boundingBox())!; expect(bounds.width).toBeGreaterThanOrEqual(44); expect(bounds.height).toBeGreaterThanOrEqual(44); }
  await page.clock.runFor(4500);
  await expect(controls.first()).toHaveAttribute("aria-pressed", "true");
  const next = page.getByRole("button", { name: "Destacado siguiente" });
  await next.focus();
  await next.press("Enter");
  await expect(controls.nth(1)).toHaveAttribute("aria-pressed", "true");
  await expect(next).toBeFocused();
});

test("owned notices use a compact grid without overlapping status badges", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto("/my-listings");
  const list = page.getByRole("list", { name: "Mis avisos publicados", exact: true });
  const frame = (await list.boundingBox())!;
  const card = (await list.locator("article").first().boundingBox())!;
  expect(card.width).toBeLessThan(frame.width / 2);
  await page.setViewportSize({ width: 320, height: 568 });
  for (const article of await list.locator("article").all()) {
    const resolved = article.getByText("Resuelto", { exact: true });
    if (!(await resolved.count())) continue;
    const type = article.getByText(/^(Perdido|Encontrado)$/, { exact: true });
    const a = (await type.boundingBox())!, b = (await resolved.boundingBox())!;
    const overlap = Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
    expect(overlap).toBe(0);
  }
});

test("a map cluster panel stays inside a short map viewport", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 400 });
  await blockMapTiles(page);
  await page.goto("/map");
  await expect(page.locator(".leaflet-container")).toBeVisible();
  await expect(page.getByText("Cargando mapa de avisos…")).toHaveCount(0);
  const cluster = page.locator(".leaflet-marker-icon").filter({ has: page.locator(".zafe-map-cluster") }).first();
  await expect(cluster).toBeVisible();
  await cluster.click();
  await cluster.click();
  const panel = page.getByRole("region", { name: /avisos en esta zona/i });
  await expect(panel).toBeVisible();
  const map = (await page.locator(".leaflet-container").boundingBox())!;
  const bounds = (await panel.boundingBox())!;
  expect(bounds.y).toBeGreaterThanOrEqual(map.y);
  expect(bounds.y + bounds.height).toBeLessThanOrEqual(map.y + map.height + 1);
  await expect(panel.getByRole("button", { name: "Cerrar avisos de esta zona" })).toBeVisible();
});

test("owners can read the full notice details without a duplicated resolved action", async ({ page }) => {
  await page.goto(notices[0].path);
  await page.getByRole("button", { name: "Ver detalles del aviso", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Detalles del aviso", exact: true });
  await expect(dialog.getByText(notices[0].title, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Cerrar ventana" }).click();
  await page.goto(notices[2].path);
  await expect(page.getByRole("button", { name: "Detalles", exact: true })).toHaveCount(1);
});

test("Escape closes only the top sign-in dialog over a contact panel", async ({ browser }) => {
  const context = await browser.newContext({ baseURL: "http://127.0.0.1:3100", storageState: { cookies: [], origins: [] } });
  try {
    const page = await context.newPage();
    await page.goto(notices[0].path);
    await page.getByRole("button", { name: "Ver contacto", exact: true }).click();
    const contact = page.getByRole("dialog", { name: "Contacto", exact: true });
    await contact.getByRole("button", { name: "Ver contacto", exact: true }).click();
    const account = page.getByRole("dialog", { name: "Entrá a tu cuenta", exact: true });
    await expect(account).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(account).toHaveCount(0);
    await expect(contact).toBeVisible();
  } finally { await context.close(); }
});

test("resolving an owned notice returns focus to its updated heading", async ({ page }) => {
  await page.goto(notices[0].path);
  const close = page.getByRole("button", { name: "Cerrar aviso", exact: true });
  await close.click();
  await expect(page.getByRole("dialog")).toContainText("No se puede deshacer.");
  await page.getByRole("button", { name: "Cancelar", exact: true }).click();
  await expect(close).toBeFocused();
  await expect(page.getByText("Resuelto", { exact: true })).toHaveCount(0);
  await close.click();
  await page.getByRole("button", { name: "Lo recuperé", exact: true }).click();
  await expect(page.getByText("Resuelto", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
});

test("empty search results offer to clear the search", async ({ page }) => {
  await page.goto("/?q=sincoincidenciasficticias");
  await page.getByRole("link", { name: "Limpiar búsqueda y filtros", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
});

test("the header remains reachable with double sized text", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/privacy");
  await page.evaluate(() => document.documentElement.style.fontSize = "200%");
  const header = page.getByRole("banner");
  for (const control of await header.locator("a,button").all()) {
    await expect(control).toBeVisible();
    const bounds = (await control.boundingBox())!;
    expect(bounds.x).toBeGreaterThanOrEqual(0);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(321);
  }
});

test("failed map tiles explain recovery without removing the notices", async ({ page }) => {
  await page.route("https://server.arcgisonline.com/**", (route) => route.abort());
  await page.goto("/map");
  await expect(page.getByRole("alert").filter({ hasText: "No pudimos cargar el fondo del mapa." })).toBeVisible();
  await expect(page.getByRole("button", { name: "Reintentar fondo del mapa" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Ver avisos en el listado" })).toBeVisible();
  await page.unroute("https://server.arcgisonline.com/**");
  const tile = await sharp({ create: { width: 256, height: 256, channels: 3, background: "#edf7ef" } }).png().toBuffer();
  await page.route("https://server.arcgisonline.com/**", (route) => route.fulfill({ contentType: "image/png", body: tile }));
  await page.getByRole("button", { name: "Reintentar fondo del mapa" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "No pudimos cargar el fondo del mapa." })).toHaveCount(0);
});

test("a notice without a photo exposes its full description", async ({ page }) => {
  await page.goto(notices[2].path);
  await expect(page.getByRole("region", { name: "Información del aviso" })).toContainText("Creado por la suite");
  await expect(page.getByRole("region", { name: "Información del aviso" })).toContainText("Centro, Santa Fe");
});

test("search precedes featured notices and the brand keeps its original typeface", async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await page.goto("/");
  const search = (await page.getByRole("search").boundingBox())!;
  const featured = (await page.getByRole("heading", { name: "Destacados", exact: true }).boundingBox())!;
  expect(search.y).toBeLessThan(featured.y);
  const font = await page.getByRole("banner").locator(".font-brand").evaluate((node) => getComputedStyle(node).fontFamily);
  expect(font.toLowerCase()).toContain("pacifico");
  const count = page.locator("p").filter({ hasText: /avisos? recuperados?/ }).first();
  const value = Number.parseInt((await count.innerText()).trim(), 10);
  await expect(count).toContainText(value === 1 ? "aviso recuperado" : "avisos recuperados");
});
