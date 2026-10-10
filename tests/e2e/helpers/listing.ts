import { expect, type APIRequestContext, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { requireSession } from "./auth";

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
  return `${prefix} ${randomUUID().slice(0, 8)}`;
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
  /** Required by the api whenever the kind is an area, and easy to forget. */
  radiusM?: number;
  locationLabel?: string;
  contact?: string;
  /** Which application the contact opens. Defaults to WhatsApp. */
  contactKind?: "WHATSAPP" | "INSTAGRAM" | "EMAIL";
  /** `null` skips the upload, which is how the missing photo case is tested. */
  photo?: string | null;
};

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
  const photo = options.photo === undefined ? PHOTO_FIXTURE : options.photo;

  await page.goto("/publish");
  await blockMapTiles(page);

  await page
    .getByRole("radio", { name: options.type === "FOUND" ? "Lo encontré" : "Lo perdí" })
    .check();

  await page.getByLabel("Título").fill(title);
  await page.getByLabel("Descripción").fill(description);

  const nextToLocation = page.getByRole("button", { name: "Continuar a Ubicación" });
  if (await nextToLocation.isVisible()) {
    await nextToLocation.click();
  }

  await page.getByLabel("Ubicación (texto)").fill(locationLabel);

  if (options.locationKind === "AREA") {
    await page
      .getByRole("button", { name: "Un círculo alrededor del lugar (radio en metros)" })
      .click();
  }

  if (options.locationKind === "ROUTE") {
    await page
      .getByRole("button", { name: "Una línea de colectivo o ruta dibujada" })
      .click();
    await drawRoute(page);
  }

  const nextToContact = page.getByRole("button", { name: "Continuar a Contacto" });
  if (await nextToContact.isVisible()) {
    await nextToContact.click();
  }

  await page.getByLabel("WhatsApp").fill(contact);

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
    photoUrl: string;
  };

  await page.waitForURL("**/published**");

  const token = await readPrivateToken(page);

  return {
    id: body.id,
    path: body.path,
    token,
    title,
    contact,
    photoUrl: body.photoUrl,
  };
}

/** Reads the private token out of the success screen, where a visitor sees it. */
export async function readPrivateToken(page: Page): Promise<string> {
  const link = await page.locator("code").first().innerText();
  const token = /token=([A-Za-z0-9_-]+)$/.exec(link)?.[1];

  expect(token, `private link not found in: ${link}`).toBeTruthy();

  return token!;
}

/** Uploads through the real presign flow and waits for the server to answer. */
export async function uploadPhoto(page: Page, file: string): Promise<void> {
  const input = page.getByLabel("Foto");

  await input.setInputFiles(file);

  // The form repeats the status in a live region for screen readers, so the
  // visible hint is addressed through the id the input points at.
  const hintId = await input.getAttribute("aria-describedby");

  await expect(page.locator(`[id="${hintId}"]`)).toHaveText("Foto lista.", {
    timeout: 30_000,
  });
}

/**
 * Map tiles come from a third party. Blocking them keeps the run offline and
 * fast, and click coordinates do not depend on the tiles being painted.
 */
export async function blockMapTiles(page: Page): Promise<void> {
  await page.route(/cartocdn\.com|basemaps\.|tile\.openstreetmap\.org/, (route) =>
    route.abort(),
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

  expect([200, 204, 401, 404]).toContain(response.status());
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
    calls += 1;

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
  const photo = overrides.photo === null ? null : PHOTO_FIXTURE;

  let photoKey: string | undefined;
  let photoContentType: "image/jpeg" | undefined;

  if (photo) {
    const bytes = await readFile(photo);
    const presign = await request.post("/api/uploads/presign", {
      data: { contentType: "image/jpeg", sizeBytes: bytes.byteLength },
    });

    expect(presign.status()).toBe(201);

    const { key, url } = (await presign.json()) as { key: string; url: string };

    const upload = await request.put(url, {
      headers: { "content-type": "image/jpeg" },
      data: bytes,
    });

    expect(upload.status()).toBe(200);

    photoKey = key;
    photoContentType = "image/jpeg";
  }

  const title = overrides.title ?? uniqueTitle("Aviso sembrado");

  // The body is written out rather than spread from the overrides: `photo` has
  // already been consumed by the upload above, and spreading it would send a
  // field the api does not read.
  const created = await request.post("/api/posts", {
    data: {
      type: overrides.type ?? "LOST",
      title: overrides.title ?? uniqueTitle("Aviso sembrado"),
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
    },
  });

  expect(created.status(), await created.text()).toBe(201);

  const body = (await created.json()) as { id: string; path: string; photoUrl: string | null };
  const cookie = created.headers()["set-cookie"] ?? "";
  const value = /zafe_pending_token=([^;]+)/.exec(decodeURIComponent(cookie))?.[1] ?? "";
  const token = value.slice(value.indexOf(":") + 1);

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
): Promise<PublishedListing[]> {
  const created: PublishedListing[] = [];

  // A few at a time. Each notice is re-encoded with sharp on the way in, so
  // doing twenty one in a row takes minutes and doing them together takes
  // seconds.
  const batchSize = 5;

  for (let start = 0; start < count; start += batchSize) {
    const batch = Array.from(
      { length: Math.min(batchSize, count - start) },
      (_, index) => seedListing(page, { title: `Aviso sembrado ${start + index + 1}` }),
    );

    created.push(...(await Promise.all(batch)));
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
  await page.getByRole("button", { name: "Marcar como resuelto" }).click();

  const question = page.getByRole("group", { name: "¿Cómo terminó esto?" });

  await question.getByText(reason === "RECOVERED" ? "Lo recuperé." : "Dejé de buscar.").click();
  await question.getByRole("button", { name: "Marcar como resuelto" }).click();
}
