import "dotenv/config";

import path from "node:path";

import { chromium, type Page } from "@playwright/test";
import { mkdir } from "node:fs/promises";

/**
 * Signing the browser suite in, once for the whole run.
 *
 * Publishing is behind an account, so every test that seeds a notice needs a
 * session. Asking for a link per test meant a hundred round trips through the
 * catcher and, worse, fought the provider's own limit: GoTrue allows one magic
 * link every `max_frequency` per address, five seconds in the local stack, so the
 * suite throttled itself into failing its own seeds with "you can only request
 * this after 0 seconds". So the session is created once in `global-setup.ts`,
 * written to a state file, and every context in every project starts from it.
 *
 * The sign in still goes through the real route and the real link. There is no
 * shortcut that mints a session directly, because a shortcut would stop testing
 * the one thing that matters here: that the link arrives, that the callback
 * exchanges the code, and that the cookies it leaves are the ones the gates
 * accept.
 */

/** Mailpit, where `bunx supabase start` collects everything Supabase sends. */
const MAILPIT = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";

/** One address for the whole run. Supabase would not care and neither do we. */
const DEFAULT_EMAIL = "e2e@zafe.test";

/** The cookie `@supabase/ssr` writes for the session. */
const SESSION_COOKIE = /^sb-.*-auth-token$/;

/** Where the session is kept, shared by `global-setup.ts` and the config. */
const DEFAULT_STATE = "tests/.auth/user.json";

/**
 * The suite drives the server the config started, which is never the one in
 * `.env`. Reading `NEXT_PUBLIC_SITE_URL` here would point the sign in at the dev
 * server instead, and the callback would land on a port that is not listening.
 */
function baseUrl(): string {
  return `http://127.0.0.1:${Number(process.env.E2E_PORT ?? 3100)}`;
}

async function hasSession(page: Page): Promise<boolean> {
  const cookies = await page.context().cookies();

  return cookies.some((cookie) => SESSION_COOKIE.test(cookie.name));
}

type MailpitMessage = { ID: string; Created?: string; To?: { Address: string }[] };

/**
 * Waits for the link addressed to the suite's account.
 *
 * `since` matters more than it looks. The catcher keeps every message it has
 * ever received, so a poll that finds nothing new yet would happily return the
 * link from the previous run. That code has already been spent, the callback
 * comes back with an error, and the failure points at the auth code instead of at
 * a stale message.
 */
async function readLink(since: number, email: string): Promise<string> {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const list = (await (
      await fetch(`${MAILPIT}/api/v1/messages?limit=10`)
    ).json()) as { messages?: MailpitMessage[] };

    for (const message of list.messages ?? []) {
      if (!message.To?.some((to) => to.Address === email)) {
        continue;
      }

      const created = Date.parse(message.Created ?? "");

      // A message without a readable timestamp is taken rather than discarded:
      // dropping it would turn a quirk of the catcher into a hung test.
      if (Number.isFinite(created) && created < since) {
        continue;
      }

      const full = (await (
        await fetch(`${MAILPIT}/api/v1/message/${message.ID}`)
      ).json()) as { Text?: string };

      const link = /verify\?[^)\s]+/.exec(full.Text ?? "")?.[0];

      if (link) {
        return link;
      }
    }

    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  throw new Error(
    `No llegó ningún enlace a ${MAILPIT} para ${email}. ¿Está corriendo \`bunx supabase start\`?`,
  );
}

async function signIn(page: Page, email: string): Promise<void> {
  const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321";

  // Two seconds of slack, so a message stamped marginally before the request was
  // made still counts as new.
  const since = Date.now() - 2_000;

  // Any page will do: the route only writes a cookie. `/` is the one that is
  // already open, and it is where a visitor would start.
  await page.goto("/");

  const asked = await page.request.post("/api/auth/otp", { data: { email } });

  if (asked.status() !== 202) {
    throw new Error(`El pedido del enlace respondió ${asked.status()} en vez de 202.`);
  }

  const link = await readLink(since, email);

  // Following the link bounces through GoTrue and back into /auth/callback, which
  // trades the code for cookies. Waiting for the landing page is what proves it
  // worked, rather than trusting that the navigation happened.
  await page.goto(`${supabase}/auth/v1/${link}`);
  await page.waitForURL((url) => !url.searchParams.has("error"));

  if (!(await hasSession(page))) {
    throw new Error("El enlace llegó y el callback no dejó ninguna cookie de sesión.");
  }
}

/**
 * Signs the suite in once and leaves the state on disk for every context.
 *
 * It drives a real browser rather than the api fixture because the code exchange
 * happens through navigation, and a request context cannot follow the redirect the
 * way a visitor's browser does.
 */
export async function writeSessionState(
  target = DEFAULT_STATE,
  email = DEFAULT_EMAIL,
): Promise<void> {
  const resolved = path.resolve(target);

  await mkdir(path.dirname(resolved), { recursive: true });

  const browser = await chromium.launch();
  const context = await browser.newContext({ baseURL: baseUrl() });

  try {
    await signIn(await context.newPage(), email);
    await context.storageState({ path: resolved });
  } finally {
    await context.close();
    await browser.close();
  }
}

/**
 * Fails loudly when a context has no session.
 *
 * There is no signing in here on purpose. If the state file is missing or stale,
 * the honest failure is this one, which says where to look, rather than a hundred
 * anonymous seeds that each report a 401 nobody can explain.
 */
export async function requireSession(page: Page): Promise<void> {
  if (await hasSession(page)) {
    return;
  }

  throw new Error(
    "El contexto no tiene sesión. Debería venir de `tests/.auth/user.json`, que escribe " +
      "`global-setup.ts`. Si lo borraste o quedó viejo, borrá el archivo y volvé a correr la suite.",
  );
}
