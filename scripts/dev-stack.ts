import { spawn, spawnSync } from "node:child_process";

const shell = process.platform === "win32";
const localDatabaseUrl =
  "postgresql://postgres:postgres@127.0.0.1:54322/postgres?schema=public";
const localEnvironment = {
  ...process.env,
  DATABASE_URL: localDatabaseUrl,
  DIRECT_URL: localDatabaseUrl,
  UPSTASH_REDIS_REST_URL: "http://127.0.0.1:8079",
  UPSTASH_REDIS_REST_TOKEN: "zafe-local-redis-token",
  LOCAL_REDIS_REST: "1",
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

const compose = spawnSync("docker", ["compose", "up", "-d", "--wait"], {
  env: localEnvironment,
  shell,
  stdio: "inherit",
});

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
  [
    "-e",
    `import { PrismaClient } from "./src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: "${localDatabaseUrl}" }) });
const count = await prisma.listing.count();
await prisma.$disconnect();
process.exit(count === 0 ? 10 : 0);`,
  ],
  { env: localEnvironment, shell },
);

if (checkSeed.status === 10) {
  process.stdout.write("Database has no listings. Seeding demo notices...\n");
  spawnSync("bun", ["run", "scripts/seed-demo-listings.ts"], {
    env: localEnvironment,
    shell,
    stdio: "inherit",
  });
}

const app = spawn("bun", ["run", "dev"], {
  env: localEnvironment,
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
