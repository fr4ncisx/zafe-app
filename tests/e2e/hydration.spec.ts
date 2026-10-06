import { expect, test } from "@playwright/test";

/**
 * Regression guard for the Content Security Policy.
 *
 * A strict `script-src 'self'` looks right and passes every check that only
 * reads HTML, but the browser then refuses the framework bootstrap scripts, the
 * page never hydrates, and nothing a visitor can click works. These tests run a
 * real browser and look at the console, the nonces and the navigation, which is
 * the only way that failure is visible.
 */

const ROUTES = [
  "/",
  "/publish",
  "/posts/lost",
  "/posts/found",
  "/map",
  "/published",
  "/privacidad",
  "/esta-pagina-no-existe",
];

function nonceFromPolicy(policy: string | undefined): string | null {
  return /'nonce-([^']+)'/.exec(policy ?? "")?.[1] ?? null;
}

test.describe("policy and hydration", () => {
  for (const route of ROUTES) {
    test(`${route} loads with no console error and no policy violation`, async ({
      page,
    }) => {
      const errors: string[] = [];
      const violations: string[] = [];
      const failed: string[] = [];

      page.on("console", (message) => {
        if (message.type() !== "error") {
          return;
        }

        // A route that does not exist answers 404, and the browser reports the
        // status of the document it was asked for.
        if (message.location().url === page.url()) {
          return;
        }

        const text = message.text();

        errors.push(text);

        if (/Content Security Policy|Refused to|nonce/i.test(text)) {
          violations.push(text);
        }
      });

      page.on("pageerror", (error) => errors.push(error.message));

      page.on("response", (response) => {
        // A route that does not exist answers 404 on purpose.
        if (response.request().resourceType() === "document") {
          return;
        }

        if (response.status() >= 400) {
          failed.push(`${response.status()} ${response.url()}`);
        }
      });

      page.on("requestfailed", (request) => {
        const reason = request.failure()?.errorText ?? "";

        // Next cancels a prefetch it no longer needs. That is the browser doing
        // its job, not a broken page.
        if (reason.includes("ERR_ABORTED") && request.url().includes("_rsc=")) {
          return;
        }

        failed.push(`failed ${request.url()} ${reason}`);
      });

      await page.goto(route);
      await page.waitForLoadState("networkidle");

      expect(violations, `policy violations on ${route}`).toEqual([]);
      expect(failed, `failed requests on ${route}`).toEqual([]);
      expect(errors, `console errors on ${route}`).toEqual([]);
    });
  }

  for (const route of ROUTES) {
    test(`${route} nonces every script it renders`, async ({ page }) => {
      const response = await page.goto(route);
      const nonce = nonceFromPolicy(response?.headers()["content-security-policy"]);

      expect(nonce, "the policy must carry a nonce").not.toBeNull();

      // The document itself, so scripts React inserts later are out of scope:
      // under `strict-dynamic` a trusted script may load chunks with no nonce.
      const html = (await response?.text()) ?? "";
      const tags = html.match(/<script\b[^>]*>/g) ?? [];

      expect(tags.length).toBeGreaterThan(0);

      for (const tag of tags) {
        expect(tag, `script rendered without the nonce: ${tag}`).toContain(
          `nonce="${nonce}"`,
        );
      }
    });
  }

  test("two different requests get two different nonces", async ({ page }) => {
    const first = await page.goto("/");
    const second = await page.goto("/");

    const a = nonceFromPolicy(first?.headers()["content-security-policy"]);
    const b = nonceFromPolicy(second?.headers()["content-security-policy"]);

    expect(a).toBeTruthy();
    expect(b).toBeTruthy();
    expect(a).not.toBe(b);
  });

  test("navigation between pages happens in the browser", async ({ page }) => {
    await page.goto("/");

    // A marker on the window only survives a client side navigation.
    await page.evaluate(() => {
      (window as unknown as { __ojeteSpa: boolean }).__ojeteSpa = true;
    });

    // The publish link in the header, which is where the action lives now that
    // there is no bar. It is a client side link either way, which is the point.
    await page.getByRole("banner").getByRole("link", { name: "Publicar" }).click();

    await page.waitForURL(/\/publish$/);

    expect(
      await page.evaluate(() => (window as unknown as { __ojeteSpa?: boolean }).__ojeteSpa),
      "the page was reloaded from the server, so hydration did not run",
    ).toBe(true);
  });

  test("a client component reacts to input", async ({ page }) => {
    await page.goto("/publish");

    const title = page.getByLabel("Título");

    await title.fill("Gato");
    await expect(title).toHaveValue("Gato");

    // A controlled input only keeps the value if React handled the event.
    await page.getByRole("radio", { name: "Lo encontré" }).click();
    await expect(page.getByRole("radio", { name: "Lo encontré" })).toBeChecked();

    await page.reload();
    await expect(title).toHaveValue("");
  });
});
