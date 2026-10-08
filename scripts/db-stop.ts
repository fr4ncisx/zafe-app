/**
 * Stops the local Supabase stack.
 *
 * Usage:
 *   bun run db:stop
 */
import { spawnSync } from "node:child_process";

const result = spawnSync("bunx", ["--bun", "supabase", "stop"], {
  stdio: "inherit",
  shell: process.platform === "win32",
});

process.exit(result.status ?? 1);
