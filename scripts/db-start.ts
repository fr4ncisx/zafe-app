/**
 * Starts the local PostGIS container used by development and integration tests.
 *
 * Usage:
 *   bun run db:start
 */
import { spawnSync } from "node:child_process";

const result = spawnSync("docker", ["compose", "up", "-d", "--wait", "postgis"], {
  stdio: "inherit",
  shell: process.platform === "win32",
});

process.exit(result.status ?? 0);
