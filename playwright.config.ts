import { defineConfig, devices } from "@playwright/test";

import { assertDisposableE2EDatabase } from "./src/test/e2e-database-safety";

const PORT = Number(process.env.E2E_PORT ?? 3100);
const BASE_URL = `http://127.0.0.1:${PORT}`;
const STORAGE_PORT = Number(process.env.S3RVER_PORT ?? 4568);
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
 * Two extra servers are started alongside the app:
 *   - a local S3 server, so the presigned upload path is real
 *   - the Next.js production build, so the tests run what Vercel would run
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
  retries: isCI ? 2 : 0,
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
      testMatch: /responsive\.spec\.ts/,
    },
  ],

  webServer: [
    {
      command: "bun run storage:local",
      url: `http://127.0.0.1:${STORAGE_PORT}`,
      reuseExistingServer: false,
      stdout: "ignore",
      stderr: "pipe",
      timeout: 60_000,
    },
    {
      command: `bun run build && bun run start --port ${PORT}`,
      url: BASE_URL,
      reuseExistingServer: false,
      env: {
        NODE_ENV: "production",
        PORT: String(PORT),
        // The absolute urls the interface shows have to point at the server the
        // suite is driving, so the private link is the one a visitor would use.
        NEXT_PUBLIC_SITE_URL: BASE_URL,
        // The suite publishes many notices in a few minutes. The production
        // limits are the ones a visitor meets, not the ones a test needs.
        RATE_LIMIT_RELAXED: "1",
        // Photos live in the local object storage, on a private host.
        ALLOW_PRIVATE_PHOTO_HOST: "1",
      },
      stdout: "pipe",
      stderr: "pipe",
      timeout: 300_000,
    },
  ],
});
