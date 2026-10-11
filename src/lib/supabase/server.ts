import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

import { env } from "@/lib/env";
import { supabasePublicEnv } from "@/lib/supabase-env";
import { formatDisplayName, type UserSummary } from "@/lib/user";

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
    env.SUPABASE_INTERNAL_URL ?? supabasePublicEnv.NEXT_PUBLIC_SUPABASE_URL,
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

/**
 * Whether the browser carries a session, without asking Supabase.
 *
 * This exists for exactly one caller: whether to draw the "Entrar" button. That is
 * a statement about the person looking at the page, not an authorization decision
 * about a request, so it does not pay for the round trip `readSession` makes. That
 * function is what every gated route uses and it does not change to this.
 *
 * The gap is bounded and worth saying out loud. `getSession` trusts the cookie
 * rather than verifying it, so a cookie that outlived a sign out somewhere else
 * would hide the button for somebody who has no account. The consequence is not a
 * wall: publishing and revealing a contact both answer 401 and open the same
 * dialog, so a visitor in that state is one press away from the screen that fixes
 * it. Verified rather than trusted is the right call for a gate and the wrong one
 * for a label.
 */
export async function hasSessionCookie(): Promise<boolean> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  return Boolean(session);
}

export async function readUserSummary(): Promise<UserSummary | null> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.user) {
    return null;
  }

  const user = session.user;
  const fullName =
    (user.user_metadata?.full_name as string | undefined) ??
    (user.user_metadata?.name as string | undefined);
  const email = user.email ?? null;

  return {
    displayName: formatDisplayName(fullName, email),
    email,
  };
}
