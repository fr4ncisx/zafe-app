import { spawnSync } from "node:child_process";

const shell = process.platform === "win32";
const compose = spawnSync("docker", ["compose", "down"], {
  stdio: "inherit",
  shell,
});

process.exit(compose.status ?? 0);
