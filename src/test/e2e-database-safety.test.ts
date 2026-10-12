import { describe, expect, it } from "vitest";

import { assertDisposableE2EDatabase } from "./e2e-database-safety";

describe("assertDisposableE2EDatabase", () => {
  it("requires an explicit disposable database opt-in", () => {
    expect(() =>
      assertDisposableE2EDatabase({
        allowDisposableDatabase: undefined,
        databaseUrl: "postgresql://localhost/zafe_test",
      }),
    ).toThrow("E2E_ALLOW_DISPOSABLE_DATABASE=1");
  });

  it("requires a database URL", () => {
    expect(() =>
      assertDisposableE2EDatabase({
        allowDisposableDatabase: "1",
        databaseUrl: undefined,
      }),
    ).toThrow("DATABASE_URL");
  });

  it.each([
    "postgresql://localhost/zafe_test",
    "postgresql://127.0.0.1/zafe_test",
    "postgresql://[::1]/zafe_test",
  ])("accepts a loopback PostgreSQL host: %s", (databaseUrl) => {
    expect(() =>
      assertDisposableE2EDatabase({
        allowDisposableDatabase: "1",
        databaseUrl,
      }),
    ).not.toThrow();
  });

  it("rejects a database host outside loopback", () => {
    expect(() =>
      assertDisposableE2EDatabase({
        allowDisposableDatabase: "1",
        databaseUrl: "postgresql://db.example.test/zafe_test",
      }),
    ).toThrow("loopback");
  });

  it.each([
    ["host", "db.example.test"],
    ["port", "5432"],
    ["hostaddr", "203.0.113.9"],
  ])("rejects a PostgreSQL connection override in the %s query parameter", (key, value) => {
    expect(() =>
      assertDisposableE2EDatabase({
        allowDisposableDatabase: "1",
        databaseUrl: `postgresql://localhost/zafe_test?${key}=${value}`,
      }),
    ).toThrow("connection overrides");
  });

  it("does not accept a malformed 127-prefixed hostname as an IP address", () => {
    expect(() =>
      assertDisposableE2EDatabase({
        allowDisposableDatabase: "1",
        databaseUrl: "postgresql://127.not-an-ip/zafe_test",
      }),
    ).toThrow("loopback");
  });

  it("rejects a non-PostgreSQL URL", () => {
    expect(() =>
      assertDisposableE2EDatabase({
        allowDisposableDatabase: "1",
        databaseUrl: "https://localhost/zafe_test",
      }),
    ).toThrow("PostgreSQL");
  });
});
