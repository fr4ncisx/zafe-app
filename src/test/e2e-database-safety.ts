import { isIP } from "node:net";

type E2EDatabaseSafetyOptions = {
  allowDisposableDatabase: string | undefined;
  databaseUrl: string | undefined;
};

/** Refuses to start browser tests unless their target is explicitly disposable and local. */
export function assertDisposableE2EDatabase({
  allowDisposableDatabase,
  databaseUrl,
}: E2EDatabaseSafetyOptions): void {
  if (allowDisposableDatabase !== "1") {
    throw new Error(
      "End-to-end tests require E2E_ALLOW_DISPOSABLE_DATABASE=1 to confirm the database can be changed.",
    );
  }

  if (!databaseUrl) {
    throw new Error("End-to-end tests require DATABASE_URL for a disposable local database.");
  }

  let database: URL;

  try {
    database = new URL(databaseUrl);
  } catch {
    throw new Error("End-to-end tests require a valid local DATABASE_URL.");
  }

  if (database.protocol !== "postgres:" && database.protocol !== "postgresql:") {
    throw new Error("End-to-end tests require a PostgreSQL DATABASE_URL.");
  }

  const hasConnectionOverride = [
    "host",
    "port",
    "hostaddr",
    "service",
    "servicefile",
  ].some((key) => database.searchParams.has(key));

  if (hasConnectionOverride) {
    throw new Error(
      "End-to-end test DATABASE_URL cannot contain PostgreSQL connection overrides.",
    );
  }

  const host = database.hostname.toLowerCase().replace(/^\[|\]$/gu, "");
  const isLoopback =
    host === "localhost" ||
    (isIP(host) === 6 && host === "::1") ||
    (isIP(host) === 4 && host.startsWith("127."));

  if (!isLoopback) {
    throw new Error("End-to-end tests only allow a loopback database host.");
  }
}
