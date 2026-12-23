import { defineConfig, devices } from "@playwright/test";

import { assertDisposableE2EDatabase } from "./src/test/e2e-database-safety";

const PORT = Number(process.env.E2E_PORT ?? 3100);
const BASE_URL = `http://127.0.0.1:${PORT}`;
const isCI = Boolean(process.env.CI);

assertDisposableE2EDatabase({
  allowDisposableDatabase: process.env.E2E_ALLOW_DISPOSABLE_DATABASE,
  databaseUrl: process.env.DATABASE_URL,
});

/**
 * Where the signed in session lives.
 *
 * `global-setup.ts` writes it and every context starts from it, because
 * publishing is behind an account. A file rather than a fixture on purpose: the
 * session has to come from a real magic link, and asking for one per test would
 * run into GoTrue's own limit of one link per address every five seconds.
 *
 * Generated, like the image fixtures, so it is never committed.
 */
const AUTH_STATE = "tests/.auth/user.json";

/**
 * End to end tests exercise what an ordinary visitor does: browse, search,
 * publish, reveal a contact, and manage a notice through the private link.
 *
 * The local RustFS container must be healthy and its bucket initialized before
 * the tests start. Playwright starts the production build so it exercises the
 * same application mode used after deployment.
 *
 * The database is expected to be a PostGIS instance reachable through
 * DATABASE_URL, and the image fixtures come from `bun run fixtures:images`.
 * Map tiles are blocked inside the tests, so the run does not depend on a third
 * party being reachable.
 */
export default defineConfig({
  testDir: "./tests/e2e",
  outputDir: "./tests/.output",
  fullyParallel: false,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  // One worker keeps the run deterministic: the suite publishes, resolves and
  // deletes notices, and a stable order makes a failure reproducible.
  workers: 1,
  reporter: isCI
    ? [["github"], ["html", { open: "never" }]]
    : [["list"], ["html", { open: "never" }]],
  timeout: 60_000,
  expect: { timeout: 10_000 },
  globalSetup: "./tests/e2e/global-setup.ts",

  use: {
    baseURL: BASE_URL,
    storageState: AUTH_STATE,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
    actionTimeout: 15_000,
  },

  projects: [
    {
      name: "desktop-chromium",
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "mobile-chromium",
      // Pixel 5 viewport with touch, which is how most visitors will read it.
      use: { ...devices["Pixel 5"] },
      testMatch: /(?:responsive|photo-review|layout-consistency)\.spec\.ts/,
    },
  ],

  webServer: [
    {
      command: "uv run uvicorn app.main:app --host 127.0.0.1 --port 8000",
      cwd: "./services/media-guard",
      url: "http://127.0.0.1:8000/health",
      reuseExistingServer: !isCI,
      stdout: "pipe",
      stderr: "pipe",
      timeout: 120_000,
    },
    {
      command: "bun run start",
      cwd: "./services/api",
      url: "http://127.0.0.1:4000/api/health",
      reuseExistingServer: !isCI,
      env: {
        NODE_ENV: "production",
        APP_ENV: "test",
        API_PORT: "4000",
        API_HOST: "127.0.0.1",
        NEXT_PUBLIC_SITE_URL: BASE_URL,
        MEDIA_GUARD_URL: "http://127.0.0.1:8000",
        ENABLE_API_DOCS: "true",
      },
      stdout: "pipe",
      stderr: "pipe",
      timeout: 120_000,
    },
    {
      command: `bun run build && bun run start --port ${PORT}`,
      url: BASE_URL,
      reuseExistingServer: false,
      env: {
        NODE_ENV: "production",
        APP_ENV: "test",
        NEXT_PUBLIC_APP_ENV: "test",
        PORT: String(PORT),
        NEXT_PUBLIC_SITE_URL: BASE_URL,
        API_INTERNAL_URL: "http://127.0.0.1:4000",
        RATE_LIMIT_RELAXED: "1",
        ALLOW_PRIVATE_PHOTO_HOST: "1",
        ENABLE_API_DOCS: "true",
      },
      stdout: "pipe",
      stderr: "pipe",
      timeout: 300_000,
    },
  ],
});
