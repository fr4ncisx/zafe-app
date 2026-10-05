import { NextResponse } from "next/server";

import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Where a sign in lands, and where it comes back from.
 *
 * The emailed link and Google's redirect both arrive here as `?code=`, and the
 * one thing this route does is trade that code for cookies. Same route, same
 * shape, either provider: the only difference is what the visitor clicked.
 *
 * The tokens never touch the browser. That is the reason for the PKCE flow and
 * not the implicit one, where the session arrives in the url fragment and has to
 * be stored by script.
 */
export const dynamic = "force-dynamic";

/**
 * Where to send somebody afterwards.
 *
 * Only a path on this site. A `next` that starts with `//` or carries a scheme is
 * an open redirect, and this parameter comes from a url, so it is the one input
 * here that a stranger controls.
 */
function safeTarget(value: string | null): string {
  if (!value || !value.startsWith("/") || value.startsWith("//")) {
    return "/";
  }

  return value;
}

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");

  // GoTrue reports its own failures in the query when it refuses the code.
  const failure = url.searchParams.get("error_description") ?? url.searchParams.get("error");

  if (!code) {
    return NextResponse.redirect(
      new URL(`/?error=${encodeURIComponent(failure ?? "link-invalido")}`, url.origin),
    );
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    return NextResponse.redirect(
      new URL(`/?error=${encodeURIComponent(error.message)}`, url.origin),
    );
  }

  return NextResponse.redirect(new URL(safeTarget(url.searchParams.get("next")), url.origin));
}