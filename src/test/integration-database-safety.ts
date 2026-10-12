type IntegrationTestEnvironment = Readonly<Record<string, string | undefined>>;

const SAFETY_ERROR =
  "Integration tests require DATABASE_URL to target the dedicated local PostGIS test database zafetest at 127.0.0.1:54322 or localhost:5432.";

export function assertIntegrationDatabaseSafety(
  environment: IntegrationTestEnvironment,
): void {
  if (environment.RUN_INTEGRATION_TESTS !== "1") {
    throw new Error(
      "Integration tests are disabled. Set RUN_INTEGRATION_TESTS=1 only when using a dedicated local test database.",
    );
  }

  const connectionString = environment.DATABASE_URL;

  if (!connectionString) {
    throw new Error(SAFETY_ERROR);
  }

  try {
    const url = new URL(connectionString);
    const hostname = url.hostname.toLowerCase();
    const isLoopback = ["localhost", "127.0.0.1", "[::1]"].includes(hostname);
    const databaseName = decodeURIComponent(url.pathname.slice(1));
    const port = url.port;
    const hasConnectionTargetOverride = ["host", "hostaddr", "port"].some(
      (parameter) => url.searchParams.has(parameter),
    );
    const isPostgresUrl =
      url.protocol === "postgres:" || url.protocol === "postgresql:";
    const isLocalSupabase = port === "54322" && databaseName === "zafetest";
    const isCiPostgis = port === "5432" && databaseName === "zafetest";

    if (
      !isPostgresUrl ||
      !isLoopback ||
      databaseName.includes("/") ||
      hasConnectionTargetOverride ||
      (!isLocalSupabase && !isCiPostgis)
    ) {
      throw new Error(SAFETY_ERROR);
    }
  } catch {
    throw new Error(SAFETY_ERROR);
  }
}
