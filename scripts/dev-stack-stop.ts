import { spawnSync } from "node:child_process";

const shell = process.platform === "win32";
const compose = spawnSync("docker", ["compose", "down"], {
  stdio: "inherit",
  shell,
});
const supabase = spawnSync("bunx", ["--bun", "supabase", "stop"], {
  stdio: "inherit",
  shell,
});

process.exit(
  compose.status === 0 && supabase.status === 0
    ? 0
    : compose.status || supabase.status || 1,
);
