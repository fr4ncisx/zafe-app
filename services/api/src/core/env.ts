import { z } from "zod";

const base64Key32 = z
  .string()
  .min(1)
  .refine((value) => {
    try {
      return Buffer.from(value, "base64").length === 32;
    } catch {
      return false;
    }
  }, "Must be a base64 encoded 32 byte key");

export const apiEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_ENV: z.enum(["development", "test", "staging", "production"]).optional(),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  API_HOST: z.string().min(1).default("0.0.0.0"),
  DATABASE_URL: z
    .string()
    .min(1)
    .refine((value) => value.startsWith("postgres"), "Must be a postgres connection string"),
  REDIS_URL: z
    .union([
      z.literal(""),
      z.string().refine((value) => /^rediss?:\/\/.+/.test(value), "Must be a redis:// URL"),
    ])
    .default(""),
  CONTACT_ENCRYPTION_KEY: base64Key32,
  TOKEN_SECRET: base64Key32,
  OBJECT_STORAGE_ENDPOINT: z.url(),
  OBJECT_STORAGE_REGION: z.string().min(1).default("us-east-1"),
  OBJECT_STORAGE_ACCESS_KEY_ID: z.string().min(1),
  OBJECT_STORAGE_SECRET_ACCESS_KEY: z.string().min(1),
  OBJECT_STORAGE_BUCKET: z.string().min(1),
  OBJECT_STORAGE_PUBLIC_BASE_URL: z.url(),
  MEDIA_GUARD_URL: z.union([z.literal(""), z.url()]).default(""),
  MEDIA_GUARD_TOKEN: z.string().default(""),
  GEOCODER_ALLOWED_HOSTS: z.string().min(1).default("nominatim.openstreetmap.org"),
  ENABLE_API_DOCS: z.enum(["true", "false"]).default("false"),
  PHOTO_MODERATION_PILOT: z.enum(["0", "1"]).default("0"),
  GOOGLE_CLIENT_ID: z.string().default(""),
  GOOGLE_CLIENT_SECRET: z.string().default(""),
  RESEND_API_KEY: z.string().default(""),
  EMAIL_FROM: z.string().default(""),
  NEXT_PUBLIC_SITE_URL: z.url().default("http://localhost:3000"),
}).superRefine((values, ctx) => {
  const effectiveEnv = values.APP_ENV ?? values.NODE_ENV;
  const isDeployed = effectiveEnv === "staging" || effectiveEnv === "production";

  if (isDeployed && values.REDIS_URL.trim().length === 0) {
    ctx.addIssue({
      code: "custom",
      path: ["REDIS_URL"],
      message: "Required in staging and production",
    });
  }

  const hasGoogleId = values.GOOGLE_CLIENT_ID.trim().length > 0;
  const hasGoogleSecret = values.GOOGLE_CLIENT_SECRET.trim().length > 0;
  if (hasGoogleId !== hasGoogleSecret) {
    ctx.addIssue({
      code: "custom",
      path: [hasGoogleId ? "GOOGLE_CLIENT_SECRET" : "GOOGLE_CLIENT_ID"],
      message: "Set both Google OAuth values or leave both empty",
    });
  }

  const hasResend = values.RESEND_API_KEY.trim().length > 0 && values.EMAIL_FROM.trim().length > 0;
  if (isDeployed && !hasResend && !(hasGoogleId && hasGoogleSecret)) {
    ctx.addIssue({
      code: "custom",
      path: ["RESEND_API_KEY"],
      message: "Configure RESEND_API_KEY + EMAIL_FROM or Google OAuth in staging and production",
    });
  }
});

export type ApiEnv = z.infer<typeof apiEnvSchema>;

export function parseApiEnv(source: Record<string, string | undefined> = process.env): ApiEnv {
  const result = apiEnvSchema.safeParse(source);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join(".") || "env"}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid API environment: ${details}`);
  }
  return result.data;
}
