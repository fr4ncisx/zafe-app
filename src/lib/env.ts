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

  /**
   * No provider is named anywhere in this file, and nothing is derived from a
   * region slug.
   *
   * The names used to carry `B2_` and the host used to be built as
   * `https://s3.{region}.backblazeb2.com`, which put one company's idea of where a
   * bucket lives inside the storage layer. Every host this project runs against,
   * s3rver locally and MinIO when it is time, is an S3 compatible server with an
   * address you type. So the address is typed and the provider is nobody's business.
   */
  OBJECT_STORAGE_ENDPOINT: z.url("Must be a valid URL"),
  OBJECT_STORAGE_REGION: z
    .string()
    .min(1)
    // S3 clients insist on a region even when the server has no opinion about one.
    // MinIO ignores it; s3rver ignores it.
    .default("us-east-1"),
  OBJECT_STORAGE_ACCESS_KEY_ID: z.string().min(1, "Required"),
  OBJECT_STORAGE_SECRET_ACCESS_KEY: z.string().min(1, "Required"),
  OBJECT_STORAGE_BUCKET: z.string().min(1, "Required"),
  OBJECT_STORAGE_PUBLIC_BASE_URL: z.url("Must be a valid URL"),

  UPSTASH_REDIS_REST_URL: z.union([z.literal(""), z.url()]).default(""),
  UPSTASH_REDIS_REST_TOKEN: z.string().default(""),
  LOCAL_REDIS_REST: z.enum(["", "1"]).default(""),
  SUPABASE_INTERNAL_URL: z.url().optional(),

  GEOCODER_ALLOWED_HOSTS: z
    .string()
    .min(1, "Required. Comma separated host list, for example nominatim.openstreetmap.org"),
}).superRefine((values, context) => {
  const hasUrl = values.UPSTASH_REDIS_REST_URL.length > 0;
  const hasToken = values.UPSTASH_REDIS_REST_TOKEN.length > 0;

  if (hasUrl !== hasToken) {
    context.addIssue({
      code: "custom",
      message: "Set both Upstash Redis values or leave both empty",
      path: [hasUrl ? "UPSTASH_REDIS_REST_TOKEN" : "UPSTASH_REDIS_REST_URL"],
    });
  }

  if (values.NODE_ENV === "production" && !hasUrl) {
    context.addIssue({
      code: "custom",
      message: "Required in production",
      path: ["UPSTASH_REDIS_REST_URL"],
    });
    context.addIssue({
      code: "custom",
      message: "Required in production",
      path: ["UPSTASH_REDIS_REST_TOKEN"],
    });
  }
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
    `Invalid environment variables:\n${details}\n\nCopy .env.example to .env and fill every required value.`,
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
