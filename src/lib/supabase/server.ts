import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

import { supabasePublicEnv } from "@/lib/supabase-env";

/**
 * Who is asking.
 *
 * Only what the application acts on: an identifier and an email, never the JWT.
 * The token stays inside the Supabase client, and a value that leaves this file is
 * a value that can end up in a log or a serialized payload by accident.
 */
export type Session = {
  userId: string;
  email: string | null;
};

/**
 * A client that reads and writes the session cookies.
 *
 * `getAll` and `setAll` are the two the library needs. The `try` around `setAll` is
 * required, not defensive: a Server Component cannot set cookies and Next throws
 * when one tries, which is the correct answer because a read-only render has
 * nowhere to put a refreshed token. Route Handlers and Server Actions, which can
 * write, go through it.
 *
 * The anon key is deliberate. It is the key the browser already holds, and
 * everything it can do is bounded by the policies in the database. The service role
 * key is never loaded anywhere in this project.
 */
export async function createSupabaseServerClient() {
  const cookieStore = await cookies();

  return createServerClient(
    supabasePublicEnv.NEXT_PUBLIC_SUPABASE_URL,
    supabasePublicEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            for (const { name, value, options } of cookiesToSet) {
              cookieStore.set(name, value, options);
            }
          } catch {
            // A Server Component rendering read only. Nothing to do and nothing to
            // report: the token in the cookie is still valid for its lifetime.
          }
        },
      },
    },
  );
}

/**
 * The current session, or null.
 *
 * `getUser` and not `getSession`, and the difference is the whole point: `getSession`
 * decodes the JWT that is in the cookie and trusts the result, so anyone can mint a
 * cookie claiming to be whoever they like and it would be believed. `getUser` asks
 * Supabase to verify the token against its own signing key, which costs one request
 * and cannot be forged.
 *
 * A visitor with no session is not an error. This runs on every page render and on
 * every gated route, so the common case is the cheap one.
 */
export async function readSession(): Promise<Session | null> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }

  return { userId: user.id, email: user.email ?? null };
}