/**
 * Stops the local PostGIS container.
 *
 * Usage:
 *   bun run db:stop
 */
import { spawnSync } from "node:child_process";

const result = spawnSync("docker", ["compose", "stop", "postgis"], {
  stdio: "inherit",
  shell: process.platform === "win32",
});

process.exit(result.status ?? 0);
