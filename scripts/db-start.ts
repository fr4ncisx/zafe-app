/**
 * Starts the local Supabase stack used by development and integration tests.
 *
 * Usage:
 *   bun run db:start
 */
import { spawnSync } from "node:child_process";

const result = spawnSync("bunx", ["--bun", "supabase", "start"], {
  stdio: "inherit",
  shell: process.platform === "win32",
});

process.exit(result.status ?? 1);
