import "server-only";

import { z } from "zod";

/**
 * Base64 encoded 32 byte key, as produced by `openssl rand -base64 32`.
 */
const base64Key32 = z
  .string()
  .min(1, "Required")
  .refine(
    (value) => {
      try {
        return Buffer.from(value, "base64").length === 32;
      } catch {
        return false;
      }
    },
    "Must be a base64 encoded 32 byte key. Generate one with: openssl rand -base64 32",
  );

const serverEnvSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),

  DATABASE_URL: z
    .string()
    .min(1, "Required")
    .refine(
      (value) => value.startsWith("postgres"),
      "Must be a postgres connection string",
    ),
  DIRECT_URL: z
    .string()
    .min(1, "Required")
    .refine(
      (value) => value.startsWith("postgres"),
      "Must be a postgres connection string",
    ),

  CONTACT_ENCRYPTION_KEY: base64Key32,
  TOKEN_SECRET: base64Key32,

  B2_ACCOUNT_ID: z.string().min(1, "Required"),
  B2_REGION: z
    .string()
    .min(1, "Required. B2 region slug, for example us-west-004"),
  B2_ACCESS_KEY_ID: z.string().min(1, "Required"),
  B2_SECRET_ACCESS_KEY: z.string().min(1, "Required"),
  B2_BUCKET: z.string().min(1, "Required"),
  B2_PUBLIC_BASE_URL: z.url("Must be a valid URL"),
  /**
   * Optional S3 endpoint override. Empty in production, where the regional
   * Backblaze host is derived from B2_REGION. Pointed at a local S3 server for
   * integration tests.
   */
  B2_ENDPOINT: z.union([z.literal(""), z.url("Must be a valid URL")]).default(""),

  UPSTASH_REDIS_REST_URL: z.url("Must be a valid URL"),
  UPSTASH_REDIS_REST_TOKEN: z.string().min(1, "Required"),

  GEOCODER_ALLOWED_HOSTS: z
    .string()
    .min(1, "Required. Comma separated host list, for example photon.komoot.io"),
});

const parsed = serverEnvSchema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => {
      const name = issue.path.join(".") || "environment";
      const message = issue.code === "invalid_type" ? "Required" : issue.message;
      return `  - ${name}: ${message}`;
    })
    .join("\n");

  throw new Error(
    `Invalid environment variables:\n${details}\n\nCopy .env.example to .env.local and fill every value.`,
  );
}

/**
 * Validated server environment. Importing this module from a Client
 * Component fails the build on purpose.
 */
export const env = parsed.data;

/** Allowed geocoder hosts, parsed once. */
export const geocoderAllowedHosts: string[] = env.GEOCODER_ALLOWED_HOSTS.split(
  ",",
)
  .map((host) => host.trim().toLowerCase())
  .filter(Boolean);
