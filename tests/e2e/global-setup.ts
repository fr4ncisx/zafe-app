import type { FullConfig } from "@playwright/test";

import { assertDisposableE2EDatabase } from "../../src/test/e2e-database-safety";
import { writeSessionState } from "./helpers/auth";

/**
 * One session for the whole run, before any test starts.
 *
 * Publishing is behind an account, so the suite needs a signed in browser. Doing
 * it per test meant asking GoTrue for a magic link a hundred times over, which is
 * both slow and a self inflicted rate limit: one link per address every five
 * seconds. Here it happens exactly once, and the state file it leaves is what the
 * context options pick up.
 *
 * The servers are already up by the time this runs, which matters because the
 * sign in goes through the app: the route asks for the link and `/auth/callback`
 * exchanges the code for cookies.
 *
 * The path is read back out of the config rather than repeated here, so the file
 * this writes and the file the contexts read are the same one by construction.
 */
export default async function globalSetup(config: FullConfig): Promise<void> {
  assertDisposableE2EDatabase({
    allowDisposableDatabase: process.env.E2E_ALLOW_DISPOSABLE_DATABASE,
    databaseUrl: process.env.DATABASE_URL,
  });

  const state = config.projects[0]?.use?.storageState;
  const target = typeof state === "string" ? state : undefined;

  await writeSessionState(target);
}
