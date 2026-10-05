import "server-only";

import { PrismaPg } from "@prisma/adapter-pg";

import { env } from "@/lib/env";

import { PrismaClient } from "@/generated/prisma/client";

/**
 * One client per process. Every instance opens its own pool, and serverless
 * functions are short lived, so this must stay a singleton on globalThis.
 */
const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

function createClient(): PrismaClient {
  const adapter = new PrismaPg({ connectionString: env.DATABASE_URL });

  return new PrismaClient({
    adapter,
    log: env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });
}

export const prisma: PrismaClient = globalForPrisma.prisma ?? createClient();

/**
 * The namespace, as a value.
 *
 * `$queryRaw` accepts `Prisma.sql` fragments to splice a validated condition in
 * and out of a query, which is the only way to write one query that optionally
 * filters without building the string by hand. Exporting it from here keeps every
 * import of it next to the client that runs the query.
 */
export { Prisma } from "@/generated/prisma/client";

if (env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
