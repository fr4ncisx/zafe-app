import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Test artifacts. The Playwright report bundles its own javascript and the
    // trace viewer is a whole application, neither of which is our code.
    "playwright-report/**",
    "test-results/**",
    "tests/.output/**",
    "tests/playwright-report/**",
    // Local object storage used by the development server.
    ".s3rver/**",
    "services/**",
  ]),
]);

export default eslintConfig;
