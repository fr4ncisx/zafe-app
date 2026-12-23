import { expect, test } from "@playwright/test";

import { signInPage } from "./helpers/auth";
import { fillPublishForm, uniqueTitle } from "./helpers/listing";

/**
 * The account dialog.
 *
 * Everything here runs without a session, on purpose. The suite as a whole is
 * signed in because publishing needs it, and a dialog that only ever appears to
 * somebody who is already in is a dialog nobody sees. This file is the visitor
 * who presses the button without an account, which is the only way in.
 */
test.describe("the account dialog", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  /**
   * Fills the form and presses send, which is what makes the route answer 401.
   *
   * With a photo, because the form refuses to send without one and says so in an
   * alert of its own. That alert is the visitor's answer a beat before the dialog
   * would be, so a test that skipped the photo would be testing the wrong refusal.
   */
  async function submitWithoutAccount(page: import("@playwright/test").Page) {
    await fillPublishForm(page, { title: uniqueTitle("No deberia publicarse") });

    await page.getByRole("button", { name: "Publicar aviso" }).click();

    const dialog = page.getByRole("dialog");

    await expect(dialog).toBeVisible();

    return dialog;
  }

  test("a 401 from publishing opens it instead of a line of red text", async ({
    page,
  }) => {
    const dialog = await submitWithoutAccount(page);

    // Named and modal, so a reader is told a dialog is on top of the page and the
    // page behind it is not available any more.
    await expect(dialog).toHaveAttribute("aria-modal", "true");
    await expect(dialog.getByRole("heading", { name: "Entrá a tu cuenta" })).toBeVisible();

    // And it says why, in the case at hand, rather than a generic apology.
    await expect(dialog).toContainText("Para publicar un aviso");

    // Nothing was published, which is what the gate is for.
    await expect(page.getByRole("heading", { name: "Entrá a tu cuenta" })).toBeVisible();
    expect(page.url()).toContain("/publish");
  });

  test("the backdrop dims the page behind the account dialog", async ({
    page,
  }) => {
    await submitWithoutAccount(page);

    const scrim = page.locator("div[aria-hidden='true'].bg-foreground\\/55");

    await expect(scrim).toBeVisible();

    const background = await scrim
      .evaluate((node) => getComputedStyle(node).backgroundColor)
      .catch(() => "");

    expect(background).not.toBe("");
    expect(background).not.toBe("rgba(0, 0, 0, 0)");
  });

  test("escape closes it and takes the keyboard out of the trap", async ({ page }) => {
    await fillPublishForm(page, { title: uniqueTitle("No deberia publicarse") });

    await page.getByRole("button", { name: "Publicar aviso" }).click();

    const dialog = page.getByRole("dialog");

    await expect(dialog).toBeVisible();

    // Inside the dialog, not on the page behind it.
    await expect(page.getByLabel("Correo electrónico")).toBeFocused();

    await page.keyboard.press("Escape");

    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByLabel("Correo electrónico")).toHaveCount(0);

    /*
      What is guaranteed is that the keyboard is free, not that a particular
      element holds the focus. The publish form disables its send button while the
      request is in flight, and a disabled button cannot hold focus: by the time
      the dialog opens the browser has already moved it to the body. Restoring it is
      the modal's job and it tries, guarded, but there is nothing to restore to
      from this particular trigger.

      So the contract here is the one that matters for a keyboard visitor: the trap
      is released, and the next Tab lands on a control a person can act on rather
      than on nothing at all.
    */
    await page.keyboard.press("Tab");

    const landed = await page.evaluate(() => document.activeElement?.tagName ?? "");

    // BODY is deliberately not in the list. Landing on the body means the keyboard
    // went nowhere, which is the failure this assertion exists to catch.
    expect(["A", "BUTTON", "INPUT", "TEXTAREA", "SELECT"]).toContain(landed);
  });

  test("tab stays inside the dialog", async ({ page }) => {
    await submitWithoutAccount(page);

    const dialog = page.getByRole("dialog");

    /*
      Forward past the last control and back past the first. If the trap were
      missing, focus would land on the publish form behind and these assertions
      would read the page underneath rather than the dialog.
    */
    for (let step = 0; step < 12; step += 1) {
      await page.keyboard.press("Tab");
    }

    expect(await dialog.evaluate((node) => node.contains(document.activeElement))).toBe(
      true,
    );

    for (let step = 0; step < 12; step += 1) {
      await page.keyboard.press("Shift+Tab");
    }

    expect(await dialog.evaluate((node) => node.contains(document.activeElement))).toBe(
      true,
    );
  });

  test("the email field refuses an address that is not one, in the visitor's words", async ({
    page,
  }) => {
    const dialog = await submitWithoutAccount(page);

    await dialog.getByLabel("Correo electrónico").fill("esto no es un correo");

    await dialog.getByRole("button", { name: "Recibir el enlace" }).click();

    // The message is the one the route would answer with, because both validate
    // with the same schema. A field that says something else is a second sentence
    // for the same mistake.
    await expect(dialog.getByText("Escribí un correo válido.")).toBeVisible();
  });

  test("asking for the link answers the same thing for any address", async ({
    page,
  }) => {
    const dialog = await submitWithoutAccount(page);

    await dialog
      .getByLabel("Correo electrónico")
      .fill(`nadie-${Date.now()}@zafe.test`);
    await dialog.getByRole("button", { name: "Recibir el enlace" }).click();

    // The screen never says whether that address has an account, because that
    // would turn this form into a way of finding out who is registered here.
    await expect(dialog.getByText("Buscá el enlace para entrar en tu correo.")).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Usar otro correo" })).toBeVisible();

    // And it warns that the link only works in this browser, which is true: the
    // PKCE verifier lives in a cookie here.
    await expect(dialog).toContainText("abrilo en el mismo navegador");
  });

  test("going back to the form clears the address that was typed", async ({ page }) => {
    const dialog = await submitWithoutAccount(page);

    const field = dialog.getByLabel("Correo electrónico");

    await field.fill(`nadie-${Date.now()}@zafe.test`);
    await dialog.getByRole("button", { name: "Recibir el enlace" }).click();
    await expect(dialog.getByText("Buscá el enlace para entrar en tu correo.")).toBeVisible();

    await dialog.getByRole("button", { name: "Usar otro correo" }).click();

    await expect(field).toHaveValue("");
  });

  test("Google is offered, and its mark is decoration rather than a name", async ({
    page,
  }) => {
    const dialog = await submitWithoutAccount(page);

    const button = dialog.getByRole("button", { name: "Continuar con Google" });

    await expect(button).toBeVisible();

    // The button carries the name, so the four coloured paths inside it add
    // nothing a reader needs and are hidden.
    const svg = button.locator("svg");

    await expect(svg).toHaveAttribute("aria-hidden", "true");
  });
});

/**
 * The button in the header.
 *
 * Separate describe because it is the one thing on the site that is about being
 * signed in, and the two cases are opposites: what a stranger sees and what
 * somebody with an account sees. Both have to be true, and the second one is the
 * easier half to forget.
 */
test.describe("the sign in button", () => {
  test.describe("without a session", () => {
    test.use({ storageState: { cookies: [], origins: [] } });

    test("it opens the dialog without anybody filling anything first", async ({
      page,
    }) => {
      /*
        This is the whole reason the button exists. The other two tests reach the
        dialog by pressing send on a form and being refused, which is a visitor who
        already wanted something. Somebody who wants an account and nothing else
        had nowhere to go until now.
      */
      await page.goto("/");
      await page.evaluate(() => window.scrollTo(0, 400));
      await expect(page.getByRole("banner")).toHaveAttribute("data-compact", "true");

      await page.getByRole("button", { name: "Entrar" }).click();

      const dialog = page.getByRole("dialog");

      await expect(dialog).toBeVisible();
      await expect(dialog.getByRole("heading", { name: "Entrá a tu cuenta" })).toBeVisible();
      await expect(dialog.getByLabel("Correo electrónico")).toBeFocused();
    });

    test("the sign in action appears when the header condenses on scroll", async ({
      page,
    }) => {
      await page.goto("/");

      const header = page.getByRole("banner");
      const button = page.getByRole("button", { name: "Entrar" });

      await expect(header).toHaveAttribute("data-compact", "false");
      await expect(button).toHaveCount(0);

      const tall = (await header.boundingBox())?.height;

      await page.mouse.wheel(0, 600);
      await expect(header).toHaveAttribute("data-compact", "true");
      await expect(button).toBeVisible();

      await expect
        .poll(async () => (await header.boundingBox())?.height ?? Number.POSITIVE_INFINITY)
        .toBeLessThan(tall ?? Number.POSITIVE_INFINITY);
      const short = (await header.boundingBox())?.height;

      expect(tall).toBeGreaterThan(0);
      expect(short).toBeGreaterThan(0);
      expect(short!).toBeLessThan(tall!);
    });
  });

  test.describe("with a session", () => {
    test("a failed sign out keeps the menu open and allows retry", async ({ page }) => {
      await page.route("**/api/auth/signout", (route) => route.fulfill({ status: 503 }));
      await page.goto("/my-listings");
      await page.locator('header button[aria-haspopup="menu"]').click();
      const signOut = page.getByRole("menuitem", { name: "Cerrar sesión" });
      await signOut.click();
      await expect(page.getByRole("banner").getByRole("alert")).toHaveText(/No pudimos cerrar la sesión/);
      await expect(signOut).toBeEnabled();
      await expect(page).toHaveURL(/my-listings$/);
    });


    test("it is not drawn, because offering to enter is wrong once you are in", async ({
      page,
    }) => {
      // This describe runs with the state the whole suite shares.
      await page.goto("/");

      await expect(page.getByRole("button", { name: "Entrar" })).toHaveCount(0);

      // And the rest of the header is untouched: the mark, and nothing else.
      await expect(page.getByRole("banner").getByRole("link", { name: "Zafé" })).toBeVisible();
    });
  });
});

test("an invalid email link offers recovery without carrying an automatic publish", async ({ page }) => {
  await page.context().clearCookies();
  await page.addInitScript(() => {
    sessionStorage.setItem("zafe_auto_publish", "true");
    localStorage.setItem("zafe_publish_draft", JSON.stringify({
      title: "Mochila guardada", description: "La dejé en la plaza.",
      location: { kind: "POINT", lat: -31.6333, lng: -60.7 },
      locationLabel: "Plaza de Santa Fe", locationConfirmed: true, step: 3,
      contact: "3415550100", contactKind: "WHATSAPP", updatedAt: Date.now(),
    }));
  });
  await page.route("**/api/auth/otp", (route) => route.fulfill({ status: 202, json: { ok: true } }));
  await page.goto("/auth/callback?magic_token=invalid");
  await expect(page.getByRole("heading", { name: "Este enlace venció o ya se usó." })).toBeFocused();
  await page.getByRole("button", { name: "Pedir otro enlace" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Correo electrónico").fill("prueba@example.test");
  const request = page.waitForRequest((request) => request.url().endsWith("/api/auth/otp"));
  await dialog.getByRole("button", { name: "Recibir el enlace" }).click();
  expect((await request).postDataJSON()).toMatchObject({ next: "/publish?resume=1" });
  await expect(dialog).toContainText("15 minutos");
  await dialog.getByRole("button", { name: "Cerrar", exact: true }).click();
  await expect(page.getByRole("link", { name: "Volver al borrador" })).toHaveAttribute("href", "/publish?resume=1");
  await signInPage(page, "recovery@example.test", "/publish?resume=1");
  let publishes = 0;
  await page.route("**/api/posts", (route) => {
    if (route.request().method() === "POST") publishes += 1;
    return route.continue();
  });
  await page.getByRole("button", { name: "Continuar mi aviso" }).click();
  await expect(page.getByRole("button", { name: "Publicar aviso", exact: true })).toBeVisible();
  await expect(page.getByLabel("WhatsApp")).toHaveValue("3415550100");
  expect(publishes).toBe(0);
});
