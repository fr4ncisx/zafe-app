import { createBrowserClient } from "@supabase/ssr";

import { supabasePublicEnv } from "@/lib/supabase-env";

/**
 * The browser side of the session.
 *
 * It exists for one reason beyond convenience: the PKCE code verifier. When a
 * sign in starts, GoTrue hands the browser a verifier and expects it back when
 * the emailed link returns with `?code=`. If the verifier lives in memory it is
 * gone by then, and the exchange fails with "PKCE code verifier not found in
 * storage". `createBrowserClient` keeps it in a cookie, which is what
 * `/auth/callback` reads on the server.
 *
 * One client per tab, on purpose. Creating a second one makes a second
 * `onAuthStateChange` subscription and a second copy of the verifier, and the two
 * then overwrite each other's storage.
 */
let client: ReturnType<typeof createBrowserClient> | null = null;

export function createSupabaseBrowserClient() {
  client ??= createBrowserClient(
    supabasePublicEnv.NEXT_PUBLIC_SUPABASE_URL,
    supabasePublicEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      auth: {
        // The emailed link must come back as `?code=` and not as tokens in the
        // url fragment, so the exchange happens on the server and the session
        // ends up in HttpOnly cookies.
        flowType: "pkce",
      },
    },
  );

  return client;
}