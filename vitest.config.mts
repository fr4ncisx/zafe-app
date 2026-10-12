import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      // The published package throws outside a react-server environment.
      // Tests run in plain Node, so they resolve to the empty module.
      "server-only": fileURLToPath(
        new URL("./node_modules/server-only/empty.js", import.meta.url),
      ),
    },
  },
  test: {
    projects: [
      {
        test: {
          name: "unit",
          include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
          exclude: [
            "**/*.integration.test.ts",
            "**/*.integration.test.tsx",
          ],
        },
      },
      {
        // Uses a dedicated local PostGIS database and opts in through setup.
        test: {
          name: "integration",
          include: [
            "src/**/*.integration.test.ts",
            "src/**/*.integration.test.tsx",
          ],
          setupFiles: [
            fileURLToPath(
              new URL("./src/test/integration-database-setup.ts", import.meta.url),
            ),
          ],
          fileParallelism: false,
        },
      },
    ],
  },
});
