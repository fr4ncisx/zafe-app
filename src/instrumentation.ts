/**
 * Runs once per server process, before any request is served.
 *
 * The conditional import keeps the SDK out of the bundle when there is no DSN,
 * so a local run or a pull request builds exactly the code it would without
 * monitoring.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("../sentry.server.config");
    if (process.env.NODE_ENV !== "production") {
      const { ensureLocalStorage } = await import("@/lib/local-storage-daemon");
      await ensureLocalStorage();
    }
  }

  if (process.env.NEXT_RUNTIME === "edge") {
    await import("../sentry.edge.config");
  }
}
