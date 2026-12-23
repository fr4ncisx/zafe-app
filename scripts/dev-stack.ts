import { spawn, spawnSync } from "node:child_process";

const shell = process.platform === "win32";
const localDatabaseUrl =
  "postgresql://postgres:postgres@127.0.0.1:54322/postgres?schema=public";
const localEnvironment = {
  ...process.env,
  DATABASE_URL: localDatabaseUrl,
  DIRECT_URL: localDatabaseUrl,
  REDIS_URL: "redis://:zafe-local-redis-password@127.0.0.1:6379",
  NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
  OBJECT_STORAGE_ENDPOINT: "http://127.0.0.1:9000",
  OBJECT_STORAGE_REGION: "us-east-1",
  OBJECT_STORAGE_ACCESS_KEY_ID: "ZAFELOCAL",
  OBJECT_STORAGE_SECRET_ACCESS_KEY: "zafe-local-only-password",
  OBJECT_STORAGE_BUCKET: "zafe-local",
  OBJECT_STORAGE_PUBLIC_BASE_URL: "http://127.0.0.1:9000/zafe-local",
  RUSTFS_ACCESS_KEY: "ZAFELOCAL",
  RUSTFS_SECRET_KEY: "zafe-local-only-password",
  RUSTFS_CORS_ALLOWED_ORIGINS:
    "http://localhost:3000,http://127.0.0.1:3100",
  ALLOW_PRIVATE_PHOTO_HOST: "1",
};

process.stdout.write("Starting local infrastructure with Docker Compose (PostGIS, Redis, RustFS).\n");

const compose = spawnSync(
  "docker",
  ["compose", "up", "-d", "--wait", "postgis", "redis", "rustfs"],
  {
    env: localEnvironment,
    shell,
    stdio: "inherit",
  },
);

if (compose.error) {
  process.stderr.write(`${compose.error.message}\n`);
  process.exit(1);
}

if (compose.status !== 0) {
  process.exit(compose.status ?? 1);
}

const storage = spawnSync("bun", ["run", "storage:local"], {
  env: localEnvironment,
  shell,
  stdio: "inherit",
});

if (storage.error) {
  process.stderr.write(`${storage.error.message}\n`);
  process.exit(1);
}

if (storage.status !== 0) {
  process.exit(storage.status ?? 1);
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

const checkSeed = spawnSync(
  "bun",
  ["--cwd", "services/api", "run", "typecheck"],
  { env: localEnvironment, shell, stdio: "inherit" },
);
if (checkSeed.status !== 0) {
  process.exit(checkSeed.status ?? 1);
}

const mediaGuard = spawn(
  "uv",
  ["run", "uvicorn", "app.main:app", "--reload", "--host", "127.0.0.1", "--port", "8000"],
  {
    cwd: "services/media-guard",
    env: localEnvironment,
    shell,
    stdio: "inherit",
  },
);

const api = spawn("bun", ["run", "dev"], {
  cwd: "services/api",
  env: { ...localEnvironment, API_PORT: "4000", MEDIA_GUARD_URL: "http://127.0.0.1:8000" },
  shell,
  stdio: "inherit",
});

const app = spawn("bun", ["run", "dev"], {
  env: { ...localEnvironment, API_INTERNAL_URL: "http://127.0.0.1:4000" },
  shell,
  stdio: "inherit",
});

function shutdown() {
  mediaGuard.kill();
  api.kill();
  app.kill();
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

app.on("error", (error) => {
  process.stderr.write(`${error.message}\n`);
  process.exitCode = 1;
});

app.on("exit", (code, signal) => {
  mediaGuard.kill();
  api.kill();
  process.exitCode = code ?? (signal ? 1 : 0);
});
