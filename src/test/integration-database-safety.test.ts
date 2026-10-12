import { describe, expect, it } from "vitest";

import { assertIntegrationDatabaseSafety } from "./integration-database-safety";

describe("integration database safety", () => {
  it("allows an explicitly enabled local Supabase PostGIS database", () => {
    expect(() =>
      assertIntegrationDatabaseSafety({
        RUN_INTEGRATION_TESTS: "1",
        DATABASE_URL:
          "postgresql://postgres:postgres@127.0.0.1:54322/zafetest?schema=public",
      }),
    ).not.toThrow();
  });

  it("allows the explicitly enabled CI PostGIS database", () => {
    expect(() =>
      assertIntegrationDatabaseSafety({
        RUN_INTEGRATION_TESTS: "1",
        DATABASE_URL:
          "postgresql://postgres:postgres@localhost:5432/zafetest?schema=public",
      }),
    ).not.toThrow();
  });

  it("requires an explicit opt-in", () => {
    expect(() =>
      assertIntegrationDatabaseSafety({
        DATABASE_URL:
          "postgresql://postgres:postgres@127.0.0.1:54322/postgres?schema=public",
      }),
    ).toThrow(/RUN_INTEGRATION_TESTS=1/);
  });

  it("rejects databases outside loopback", () => {
    expect(() =>
      assertIntegrationDatabaseSafety({
        RUN_INTEGRATION_TESTS: "1",
        DATABASE_URL:
          "postgresql://postgres:postgres@database.example:5432/zafetest?schema=public",
      }),
    ).toThrow(/dedicated local PostGIS test database/);
  });

  it.each([
    "host=db.example.test",
    "port=15432",
    "hostaddr=203.0.113.10",
  ])("rejects connection target overrides in query params: %s", (override) => {
    expect(() =>
      assertIntegrationDatabaseSafety({
        RUN_INTEGRATION_TESTS: "1",
        DATABASE_URL: `postgresql://postgres:postgres@127.0.0.1:54322/zafetest?${override}`,
      }),
    ).toThrow(/dedicated local PostGIS test database/);
  });

  it("rejects the daily local Supabase database", () => {
    expect(() =>
      assertIntegrationDatabaseSafety({
        RUN_INTEGRATION_TESTS: "1",
        DATABASE_URL:
          "postgresql://postgres:postgres@127.0.0.1:54322/postgres?schema=public",
      }),
    ).toThrow(/dedicated local PostGIS test database/);
  });

  it("rejects a non-test database name on loopback even with the opt-in", () => {
    expect(() =>
      assertIntegrationDatabaseSafety({
        RUN_INTEGRATION_TESTS: "1",
        DATABASE_URL:
          "postgresql://postgres:postgres@localhost:5432/postgres?schema=public",
      }),
    ).toThrow(/dedicated local PostGIS test database/);
  });

  it("rejects a missing or malformed connection string", () => {
    for (const DATABASE_URL of [undefined, "not a database url"]) {
      expect(() =>
        assertIntegrationDatabaseSafety({
          RUN_INTEGRATION_TESTS: "1",
          DATABASE_URL,
        }),
      ).toThrow(/dedicated local PostGIS test database/);
    }
  });
});
