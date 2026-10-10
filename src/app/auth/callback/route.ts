import { NextResponse } from "next/server";

import { isRequestBlacklisted } from "@/lib/blacklist";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

function safeTarget(value: string | null): string {
  if (!value || !value.startsWith("/") || value.startsWith("//")) {
    return "/";
  }

  return value;
}

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);

  const blacklisted = await isRequestBlacklisted(request);
  if (blacklisted.blocked) {
    return NextResponse.redirect(
      new URL("/?error=acceso-suspendido", url.origin),
    );
  }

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