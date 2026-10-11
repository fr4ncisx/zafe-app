import { spawn, spawnSync } from "node:child_process";

const shell = process.platform === "win32";
const localDatabaseUrl =
  "postgresql://postgres:postgres@127.0.0.1:54322/postgres?schema=public";
const localEnvironment = {
  ...process.env,
  DATABASE_URL: localDatabaseUrl,
  DIRECT_URL: localDatabaseUrl,
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
  SUPABASE_INTERNAL_URL: "http://127.0.0.1:54321",
  UPSTASH_REDIS_REST_URL: "http://127.0.0.1:8079",
  UPSTASH_REDIS_REST_TOKEN: "zafe-local-redis-token",
  LOCAL_REDIS_REST: "1",
  S3RVER_ADDRESS: "127.0.0.1",
};

process.stdout.write("Starting Supabase local services.\n");
const supabase = spawnSync(
  "bunx",
  ["--bun", "supabase", "start"],
  { encoding: "utf8", shell },
);

if (supabase.error) {
  process.stderr.write(`${supabase.error.message}\n`);
  process.exit(1);
}

if (supabase.status !== 0) {
  process.stderr.write(supabase.stderr ?? "Supabase failed to start.\n");
  process.exit(supabase.status ?? 1);
}

const status = spawnSync(
  "bunx",
  ["--bun", "supabase", "status", "-o", "env"],
  { encoding: "utf8", shell },
);

if (status.error) {
  process.stderr.write(`${status.error.message}\n`);
  process.exit(1);
}

if (status.status !== 0) {
  process.stderr.write(status.stderr ?? "Could not read Supabase local status.\n");
  process.exit(status.status ?? 1);
}

const statusOutput = `${status.stdout ?? ""}\n${status.stderr ?? ""}`;
const anonKey =
  statusOutput.match(/^ANON_KEY=["']?([^"'\r\n]+)["']?$/m)?.[1] ?? "";

if (anonKey.length < 20) {
  process.stderr.write("Supabase did not return a valid anon key.\n");
  process.exit(1);
}

process.stdout.write("Supabase local services are ready. Starting the app stack.\n");

const redis = spawnSync("docker", ["compose", "up", "-d", "--wait"], {
  env: localEnvironment,
  shell,
  stdio: "inherit",
});

if (redis.error) {
  process.stderr.write(`${redis.error.message}\n`);
  process.exit(1);
}

if (redis.status !== 0) {
  process.exit(redis.status ?? 1);
}

for (const args of [
  ["--bun", "prisma", "generate"],
  ["--bun", "prisma", "migrate", "deploy"],
]) {
  const result = spawnSync("bunx", args, {
    env: localEnvironment,
    shell,
    stdio: "inherit",
  });

  if (result.error) {
    process.stderr.write(`${result.error.message}\n`);
    process.exit(1);
  }

  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

const app = spawn("bun", ["run", "dev"], {
  env: { ...localEnvironment, NEXT_PUBLIC_SUPABASE_ANON_KEY: anonKey },
  shell,
  stdio: "inherit",
});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => app.kill(signal));
}

app.on("error", (error) => {
  process.stderr.write(`${error.message}\n`);
  process.exitCode = 1;
});

app.on("exit", (code, signal) => {
  process.exitCode = code ?? (signal ? 1 : 0);
});
