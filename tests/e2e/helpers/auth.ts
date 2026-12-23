import "dotenv/config";

import { mkdir } from "node:fs/promises";
import path from "node:path";

import { chromium, type APIRequestContext, type Page } from "@playwright/test";

import { assertDisposableE2EDatabase } from "../../../src/test/e2e-database-safety";

const DEFAULT_EMAIL = "e2e@zafe.test";
const SESSION_COOKIE = /^zafe_session$/;
const DEFAULT_STATE = "tests/.auth/user.json";

function baseUrl(): string {
  return `http://127.0.0.1:${Number(process.env.E2E_PORT ?? 3100)}`;
}

async function hasSession(page: Page): Promise<boolean> {
  const cookies = await page.context().cookies();
  return cookies.some((cookie) => SESSION_COOKIE.test(cookie.name));
}

export async function mintE2EMagicLink(email: string, next?: string): Promise<string> {
  assertDisposableE2EDatabase({
    allowDisposableDatabase: process.env.E2E_ALLOW_DISPOSABLE_DATABASE,
    databaseUrl: process.env.DATABASE_URL,
  });

  const response = await fetch(`${baseUrl()}/api/auth/otp`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: email.toLowerCase().trim(), next }),
  });

  if (!response.ok) {
    throw new Error(`POST /api/auth/otp failed with HTTP ${response.status}`);
  }

  const payload = (await response.json()) as { devMagicLink?: string };
  if (!payload.devMagicLink) {
    throw new Error("POST /api/auth/otp did not return devMagicLink in test mode.");
  }

  const parsed = new URL(payload.devMagicLink, baseUrl());
  return `${parsed.pathname}${parsed.search}`;
}

export async function signInPage(page: Page, email: string, next?: string): Promise<void> {
  const link = await mintE2EMagicLink(email, next);
  await page.goto(link);
  await page.waitForURL((url) => !url.searchParams.has("error"));

  if (!(await hasSession(page))) {
    throw new Error("El enlace llegó y el callback no dejó ninguna cookie de sesión.");
  }
}

export async function signInRequestContext(
  request: APIRequestContext,
  email: string,
): Promise<void> {
  const link = await mintE2EMagicLink(email);
  const response = await request.get(link);
  if (!response.ok()) {
    throw new Error(`El callback E2E respondió ${response.status()}.`);
  }
}

export async function writeSessionState(
  target = DEFAULT_STATE,
  email = DEFAULT_EMAIL,
): Promise<void> {
  const resolved = path.resolve(target);

  await mkdir(path.dirname(resolved), { recursive: true });

  const browser = await chromium.launch();
  const context = await browser.newContext({ baseURL: baseUrl() });

  try {
    await signInPage(await context.newPage(), email);
    await context.storageState({ path: resolved });
  } finally {
    await context.close();
    await browser.close();
  }
}

export async function requireSession(page: Page): Promise<void> {
  if (await hasSession(page)) {
    return;
  }

  throw new Error(
    "El contexto no tiene sesión. Debería venir de `tests/.auth/user.json`, que escribe " +
      "`global-setup.ts`. Si lo borraste o quedó viejo, borrá el archivo y volvé a correr la suite.",
  );
}
