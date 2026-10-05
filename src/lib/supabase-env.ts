import { z } from "zod";

/**
 * The two Supabase values the browser is allowed to see.
 *
 * Deliberately not in `src/lib/env.ts`. That module starts with `import
 * "server-only"`, and a Client Component that imports it fails the build on
 * purpose. The anon key is meant to reach the browser: it is the key that RLS
 * constrains, not a credential, and Supabase's own docs put it in the client.
 *
 * Both still go through a schema. A missing value discovered on the first click
 * of "Iniciar sesión" is a much worse way to find out than a build that refuses
 * to start, and these are the two variables most likely to be forgotten in a
 * fresh clone.
 *
 * No secret is ever read here. The service role key never leaves the server and
 * is deliberately absent, because nothing in this project calls Supabase with it:
 * the listings live in this project's own database and the browser talks to them
 * through the Next.js routes, not through PostgREST.
 */
const publicSupabaseEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url("Must be a valid URL"),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(20, "Required"),
});

const parsed = publicSupabaseEnvSchema.safeParse({
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
});

if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => {
      const name = issue.path.join(".") || "environment";
      const message = issue.code === "invalid_type" ? "Required" : issue.message;
      return `  - ${name}: ${message}`;
    })
    .join("\n");

  throw new Error(
    `Invalid Supabase environment:\n${details}\n\nFor local development run: bunx supabase start\nand copy the anon key it prints into .env.`,
  );
}

export const supabasePublicEnv = parsed.data;

/** True when the environment points at the local stack rather than a hosted project. */
export function isLocalSupabase(url: string = supabasePublicEnv.NEXT_PUBLIC_SUPABASE_URL) {
  try {
    const { hostname } = new URL(url);

    return hostname === "127.0.0.1" || hostname === "localhost";
  } catch {
    return false;
  }
}