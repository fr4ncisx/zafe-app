import { expect, type APIRequestContext, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { requireSession } from "./auth";
import { makeTestTitle } from "../../../src/test/test-title";

/**
 * Helpers for the end to end suite.
 *
 * Everything here goes through the interface an ordinary visitor uses: buttons,
 * form fields, the map and the real upload. The single exception is cleanup,
 * which calls the documented api so a failed test does not leave data behind.
 */

export const PHOTO_FIXTURE = join(process.cwd(), "tests", "fixtures", "listing-photo.jpg");
/** Text content with a photo extension, to prove the magic byte check works. */
export const FAKE_PHOTO_FIXTURE = join(
  process.cwd(),
  "tests",
  "fixtures",
  "not-an-image.jpg",
);
/** A plain text file, to prove the browser side type check works. */
export const TEXT_FIXTURE = join(process.cwd(), "tests", "fixtures", "not-a-photo.txt");

/**
 * The fixtures are generated, not committed, so a fresh clone has to build them
 * once. Failing here with the command is friendlier than every spec erroring
 * with a missing file path.
 */
if (!existsSync(PHOTO_FIXTURE) || !existsSync(FAKE_PHOTO_FIXTURE) || !existsSync(TEXT_FIXTURE)) {
  throw new Error(
    "Missing test fixtures. Run `bun run fixtures:images` before `bun run test:e2e`.",
  );
}

/** Unique per run, so specs never collide on a title search. */
export function uniqueTitle(prefix: string): string {
  return makeTestTitle(prefix, randomUUID());
}

/** A tokenizer-friendly unique word for tests that aggregate tags globally. */
export function uniqueTag(): string {
  const vowels = "aeiou";
  const consonants = "bcdfghjklmnpqrtvwxyz";

  for (let attempt = 0; attempt < 10; attempt += 1) {
    const seed = randomUUID().replaceAll("-", "");
    const candidate = [...seed.slice(0, 9)]
      .map((character, index) => {
        const value = Number.parseInt(character, 16);
        return index % 2 === 0
          ? vowels[value % vowels.length]
          : consonants[value % consonants.length];
      })
      .join("");

    if (
      !/(.{2,3})\1+/u.test(candidate) &&
      !/^(?:as|sa|da|ad|sd|ds){2,}[a-z]?$/iu.test(candidate)
    ) {
      return candidate;
    }
  }

  throw new Error("Could not generate a unique tag for the browser test.");
}

export type PublishedListing = {
  id: string;
  /** Canonical path, `/post/{id}/{slug}`. */
  path: string;
  token: string;
  title: string;
  contact: string;
  contactKind?: "WHATSAPP" | "INSTAGRAM" | "EMAIL";
  /** Null for a notice seeded without a picture. */
  photoUrl: string | null;
};

/**
 * The form error banner. Next.js keeps a route announcer with `role="alert"`
 * mounted at all times, so every alert assertion is scoped to the page.
 */
export function formAlert(page: Page) {
  return page.getByRole("main").getByRole("alert");
}

/**
 * The count of results, addressed exactly.
 *
 * By the name of the region rather than by its shape. The count moved out of the
 * form when the search field became its own client component, and a selector that
 * describes the markup breaks the next time the markup improves.
 */
export function resultCount(page: Page) {
  return page.getByRole("main").locator('p[aria-live="polite"]').last();
}

/** Records whether a request to a path was made, without leaving a waiter behind. */
export function watchRequests(page: Page, match: (url: string) => boolean) {
  const seen: string[] = [];

  const listener = (request: { url(): string }) => {
    if (match(request.url())) {
      seen.push(request.url());
    }
  };

  page.on("request", listener);

  return {
    seen,
    stop: () => {
      page.off("request", listener);
    },
  };
}

export type PublishOptions = {
  title?: string;
  description?: string;
  type?: "LOST" | "FOUND";
  locationKind?: "POINT" | "AREA" | "ROUTE";
  /** Required when the location is a predefined bus route. */
  routeId?: string;
  /** Required by the api whenever the kind is an area, and easy to forget. */
  radiusM?: number;
  locationLabel?: string;
  contact?: string;
  /** Which application the contact opens. Defaults to WhatsApp. */
  contactKind?: "WHATSAPP" | "INSTAGRAM" | "EMAIL";
  /** `null` skips the upload, which is how the missing photo case is tested. */
  photo?: string | null;
};

export async function advanceToLocationStep(page: Page): Promise<void> {
  const title = page.getByLabel("Título del aviso");
  const description = page.getByLabel("Descripción y detalles");

  if (!(await title.inputValue())) {
    await title.fill(uniqueTitle("Aviso de prueba"));
  }

  if (!(await description.inputValue())) {
    await description.fill("Un aviso de prueba para continuar con el formulario.");
  }

  await page.getByRole("button", { name: /Continuar a Ubicación/ }).click();
  await expect(page.getByLabel("Ubicación (texto)")).toBeVisible();
}

export async function advanceToContactStep(page: Page): Promise<void> {
  const route = page.getByLabel("Línea de colectivo");

  if (await route.count()) {
    if (!(await route.inputValue())) {
      await route.selectOption("linea-1");
    }
  } else {
    const location = page.getByLabel("Ubicación (texto)");

    if (!(await location.inputValue())) {
      await stubGeocoder(page);
      await location.fill("Centro, Santa Fe");
      await page.getByRole("option", { name: "San Martin 1450, Santa Fe" }).click();
    }
  }

  await page.getByRole("button", { name: /Continuar a Contacto/ }).click();
  await expect(page.getByRole("button", { name: "WhatsApp", exact: true })).toBeVisible();
}

/**
 * Fills and submits the publish form exactly like a visitor would, then returns
 * the created listing with the private link read from the success screen.
 *
 * The caller stays on `/published` so the token screen itself can be asserted.
 */
/**
 * Fills the publish form the way a visitor does, up to the send button.
 *
 * Split out of `publishListing` for one reason: the tests that check the account
 * gate need a full form and then need to be stopped. `publishListing` insists on
 * a session and asserts a 201, so it cannot express a visitor without an account.
 * Filling the form without pressing anything is exactly what those tests need, and
 * the field labels live here rather than being written a second time.
 */
export async function fillPublishForm(
  page: Page,
  options: PublishOptions = {},
): Promise<{ title: string; contact: string }> {
  const title = options.title ?? uniqueTitle("Gato con collar verde");
  const description =
    options.description ??
    "Se escapo durante la tarde y tiene una chapita azul con su nombre.";
  const locationLabel = options.locationLabel ?? "Centro, Av. San Martin 1450";
  const contact = options.contact ?? "3415550000";
  const photo = options.photo ?? null;

  await page.goto("/publish");
  await blockMapTiles(page);

  if (options.type === "FOUND") {
    await page.getByText("Lo encontré", { exact: true }).click();
  }

  await page.getByLabel("Título del aviso").fill(title);
  await page.getByLabel("Descripción y detalles").fill(description);

  await advanceToLocationStep(page);

  if (options.locationKind !== "ROUTE") {
    await stubGeocoder(page, [{ label: locationLabel, lat: -31.6333, lng: -60.7 }]);
    await page.getByLabel("Ubicación (texto)").fill(locationLabel);
    await page.getByRole("option", { name: locationLabel, exact: true }).click();
  }

  if (options.locationKind === "AREA") {
    await page
      .getByRole("button", { name: "Rango aproximado", exact: true })
      .click();
  }

  if (options.locationKind === "ROUTE") {
    await page.getByRole("button", { name: "En colectivo", exact: true }).click();
    await page
      .getByLabel("Línea de colectivo")
      .selectOption(options.routeId ?? "linea-1");
  }

  await advanceToContactStep(page);

  const contactKind = options.contactKind ?? "WHATSAPP";
  const contactLabel = {
    WHATSAPP: "WhatsApp",
    INSTAGRAM: "Instagram",
    EMAIL: "Correo",
  }[contactKind];

  if (contactKind !== "WHATSAPP") {
    await page.getByRole("button", { name: contactLabel, exact: true }).click();
  }

  await page.getByLabel(contactLabel).fill(contact);

  if (photo) {
    await uploadPhoto(page, photo);
  }

  return { title, contact };
}

export async function publishListing(
  page: Page,
  options: PublishOptions = {},
): Promise<PublishedListing> {
  await requireSession(page);

  const { title, contact } = await fillPublishForm(page, options);

  const created = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === "/api/posts" &&
      response.request().method() === "POST",
  );

  await page.getByRole("button", { name: "Publicar aviso" }).click();

  const response = await created;

  expect(
    response.status(),
    await response.text().catch(() => ""),
  ).toBe(201);

  const body = (await response.json()) as {
    id: string;
    path: string;
    photoUrl: string | null;
  };

  let token = privateTokenFromSetCookie((await response.allHeaders())["set-cookie"]);

  try {
    await page.waitForURL("**/published**");

    const screenToken = await readPrivateToken(page);

    expect(token, "the create response should include the private delete token").toBeTruthy();
    expect(screenToken).toBe(token);

    return {
      id: body.id,
      path: body.path,
      token,
      title,
      contact,
      photoUrl: body.photoUrl,
    };
  } catch (error: unknown) {
    if (!token) {
      try {
        token = await readPrivateToken(page);
      } catch {
        // The success view may be the part that failed to render.
      }
    }

    if (token) {
      await deleteListing(page.request, { id: body.id, token });
    }

    throw error;
  }
}

/** Reads the private token out of the success screen, where a visitor sees it. */
export async function readPrivateToken(page: Page): Promise<string> {
  const link = await page.getByRole("textbox", { name: "Enlace privado", exact: true }).inputValue();
  const token = /token=([A-Za-z0-9_-]+)$/.exec(link)?.[1];

  expect(token, `private link not found in: ${link}`).toBeTruthy();

  return token!;
}

/** Extracts the one-use token the API exposes through the browser response cookie. */
export function privateTokenFromSetCookie(setCookie: string | undefined): string {
  const cookie = decodeURIComponent(setCookie ?? "");
  const value = /zafe_pending_token=([^;]+)/.exec(cookie)?.[1] ?? "";

  return value.slice(value.indexOf(":") + 1);
}

/** Reviews and finalizes a photo through the real upload flow. */
export async function uploadPhoto(page: Page, file: string): Promise<void> {
  const input = page.getByLabel("Foto", { exact: true });
  await input.setInputFiles(file);
  if (file === FAKE_PHOTO_FIXTURE) {
    await expect(page.getByRole("alert").filter({ hasText: "Elegí una foto" })).toBeVisible();
    return;
  }
  await page.getByRole("button", { name: "Usar esta foto", exact: true }).click({ timeout: 45_000 });
  await expect(page.getByText("Foto revisada y lista para publicar.", { exact: true })).toBeVisible({ timeout: 30_000 });
}

/**
 * Map tiles come from a third party. Blocking them keeps the run offline and
 * fast, and click coordinates do not depend on the tiles being painted.
 */
export async function blockMapTiles(page: Page): Promise<void> {
  await page.route(
    /cartocdn\.com|basemaps\.|tile\.openstreetmap\.org|arcgisonline\.com/,
    (route) => route.abort(),
  );
}

/** The map container, once Leaflet has mounted it. */
export function mapContainer(page: Page) {
  return page.locator(".leaflet-container").first();
}

/** Clicks inside the map, given as fractions of its box. */
export async function clickMap(
  page: Page,
  at: { x: number; y: number } = { x: 0.5, y: 0.5 },
): Promise<void> {
  const map = mapContainer(page);

  await expect(map).toBeVisible({ timeout: 20_000 });

  // The form is taller than the screen, and mouse coordinates are relative to
  // the viewport, so the map has to be on screen before its box means anything.
  await map.scrollIntoViewIfNeeded();

  const box = await map.boundingBox();

  if (!box) {
    throw new Error("the map has no box to click");
  }

  await page.mouse.click(box.x + box.width * at.x, box.y + box.height * at.y);
}

/** Adds three vertices to the route, asserting each one appears. */
export async function drawRoute(page: Page): Promise<void> {
  const vertices = page.locator(".zafe-pin--vertex");

  await clickMap(page, { x: 0.3, y: 0.35 });
  await expect(vertices).toHaveCount(1);

  await clickMap(page, { x: 0.5, y: 0.5 });
  await expect(vertices).toHaveCount(2);

  await clickMap(page, { x: 0.7, y: 0.65 });
  await expect(vertices).toHaveCount(3);
}

/** Removes a listing through the documented api. Cleanup only. */
export async function deleteListing(
  request: APIRequestContext,
  listing: { id: string; token: string },
): Promise<void> {
  const response = await request.delete(`/api/posts/${listing.id}`, {
    headers: { "x-delete-token": listing.token },
  });

  const publicNotice = await request.get(
    `/post/${listing.id}/e2e-cleanup-verification`,
    { maxRedirects: 0 },
  );

  if (response.status() === 404) {
    expect(
      publicNotice.status(),
      "a 404 cleanup response is valid only when the public notice is also gone",
    ).toBe(404);
    return;
  }

  expect([200, 204]).toContain(response.status());
  expect(
    publicNotice.status(),
    "a successful cleanup response must leave the public notice unavailable",
  ).toBe(404);
}

/** Deterministic geocoder answers, so the suite never depends on a third party. */
export async function stubGeocoder(
  page: Page,
  results: { label: string; lat: number; lng: number }[] = [
    { label: "San Martin 1450, Santa Fe", lat: -31.6333, lng: -60.7 },
    { label: "San Lorenzo 1234, Santa Fe", lat: -31.635, lng: -60.705 },
  ],
): Promise<() => number> {
  let calls = 0;

  await page.route("**/api/geocode*", async (route) => {
    if (new URL(route.request().url()).searchParams.has("q")) {
      calls += 1;
    }

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ results }),
    });
  });

  return () => calls;
}

/**
 * Creates a notice through the api, the same three calls the browser makes.
 *
 * Used to build the volume a pagination test needs, where twenty one uploads
 * through the interface would add minutes to every run. The private token comes
 * from the `set-cookie` header, which is where the browser would find it too.
 */
export async function seedListing(
  page: Page,
  overrides: Partial<{
    title: string;
    description: string;
    type: "LOST" | "FOUND";
    locationKind: "POINT" | "AREA" | "ROUTE";
    /** The api rejects an area without a radius, so seeding one needs it too. */
    radiusM: number;
    /** `null` seeds a notice with no picture at all. */
    photo: string | null;
    locationLabel: string;
    contact: string;
    contactKind?: "WHATSAPP" | "INSTAGRAM" | "EMAIL";
  }> = {},
): Promise<PublishedListing> {
  await requireSession(page);

  const request = page.request;

  // A notice without a picture is a real notice, and the suite has to be able to
  // seed one to prove the empty box renders. Skipping the upload sends neither
  // photoKey nor photoContentType, which is exactly what the form sends now.
  const photo =
    overrides.photo === undefined || overrides.photo === null
      ? null
      : PHOTO_FIXTURE;

  let photoKey: string | undefined;
  let photoContentType: "image/webp" | undefined;
  let photoReceipt: string | undefined;

  if (photo) {
    const bytes = await readFile(photo);
    const analyzed = await request.post("/api/uploads/analyze", {
      headers: { "content-type": "image/jpeg" },
      data: bytes,
      timeout: 45_000,
    });
    expect(analyzed.status(), await analyzed.text()).toBe(200);
    const analysis = await analyzed.json();
    const finalized = await request.post("/api/uploads/finalize", { data: { image: analysis.image, receipt: analysis.receipt, boxes: [] } });
    expect(finalized.status(), await finalized.text()).toBe(201);
    const final = await finalized.json();
    photoKey = final.key;
    photoContentType = "image/webp";
    photoReceipt = final.receipt;
  }

  const title = overrides.title ?? uniqueTitle("Aviso sembrado");

  // The body is written out rather than spread from the overrides: `photo` has
  // already been consumed by the upload above, and spreading it would send a
  // field the api does not read.
  const created = await request.post("/api/posts", {
    data: {
      type: overrides.type ?? "LOST",
      title,
      description:
        overrides.description ??
        "Creado por la suite para probar el listado y la paginación.",
      locationLabel: overrides.locationLabel ?? "Centro, Santa Fe",
      locationKind: overrides.locationKind ?? "POINT",
      radiusM: overrides.radiusM,
      lat: -31.6333,
      lng: -60.7,
      contact: overrides.contact ?? "3415550100",
      contactKind: overrides.contactKind ?? "WHATSAPP",
      photoKey,
      photoContentType,
      photoReceipt,
    },
  });

  expect(created.status(), await created.text()).toBe(201);

  const body = (await created.json()) as { id: string; path: string; photoUrl: string | null };
  const token = privateTokenFromSetCookie(created.headers()["set-cookie"]);

  expect(token, "the create response should include the private delete token").toBeTruthy();

  return {
    id: body.id,
    path: body.path,
    token,
    title,
    contact: overrides.contact ?? "3415550100",
    photoUrl: body.photoUrl,
  };
}

/** Seeds `count` notices and returns them so the caller can clean up. */
export async function seedListings(
  page: Page,
  count: number,
  options: { titlePrefix?: string } = {},
): Promise<PublishedListing[]> {
  const created: PublishedListing[] = [];
  const titlePrefix = options.titlePrefix ?? "Aviso sembrado";

  // Pagination fixtures do not assert image behavior, so do not pay the upload
  // and image conversion cost for every row.
  const batchSize = 5;

  for (let start = 0; start < count; start += batchSize) {
    const batch = Array.from(
      { length: Math.min(batchSize, count - start) },
      (_, index) =>
        seedListing(page, {
          title: `${titlePrefix} ${start + index + 1}`,
          photo: null,
        }),
    );

    const results = await Promise.allSettled(batch);

    for (const result of results) {
      if (result.status === "fulfilled") {
        created.push(result.value);
      }
    }

    const failed = results.find((result) => result.status === "rejected");

    if (failed?.status === "rejected") {
      try {
        await deleteAll(page.request, created);
      } catch (cleanupError: unknown) {
        throw new AggregateError(
          [failed.reason, cleanupError],
          "Seeding notices failed and the completed fixtures could not all be cleaned up.",
        );
      }

      throw failed.reason;
    }
  }

  return created;
}

/** Deletes a batch, ignoring the ones that are already gone. */
export async function deleteAll(
  request: APIRequestContext,
  listings: { id: string; token: string }[],
): Promise<void> {
  for (const listing of listings) {
    await deleteListing(request, listing);
  }
}

/**
 * Closes a notice through the interface, answering the question it now asks.
 *
 * The question replaced a single button, so every test that pressed that button
 * has to answer something. Doing it here rather than in each spec keeps the
 * wording of the question in one place, which is the same reason the schema lives
 * in one place.
 */
export async function markResolved(
  page: Page,
  reason: "RECOVERED" | "GAVE_UP" = "RECOVERED",
): Promise<void> {
  await page.getByRole("button", { name: "Cerrar aviso" }).click();

  const question = page.getByRole("group", { name: "¿Querés cerrar este aviso?" });

  await question.getByText(reason === "RECOVERED" ? "Lo recuperé" : "Ya no lo busco").click();
  await question.getByRole("button", { name: "Confirmar cierre" }).click();
}
