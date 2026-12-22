import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { SUPABASE_KEY, SUPABASE_URL, isSupabaseConfigured } from "@/lib/env";

const PUBLIC = ["/login", "/signup", "/forgot-password", "/auth/", "/offline", "/setup", "/privacy"];

/** Refreshes the session cookie and sends signed-out visitors to the login page. */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (!isSupabaseConfigured) return pathname === "/setup" ? NextResponse.next() : NextResponse.redirect(new URL("/setup", request.url));

  let response = NextResponse.next({ request });
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
      },
    },
  });
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims);

  const redirectTo = (path: string) => {
    const r = NextResponse.redirect(new URL(path, request.url));
    for (const c of response.cookies.getAll()) r.cookies.set(c);
    return r;
  };
  if (!signedIn && !PUBLIC.some((p) => pathname.startsWith(p))) {
    if (pathname.startsWith("/api/")) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
    return redirectTo(pathname === "/" ? "/login" : `/login?next=${encodeURIComponent(pathname + search)}`);
  }
  if (signedIn && (pathname === "/login" || pathname === "/signup")) return redirectTo("/");
  return response;
}

export const config = {
  matcher: ["/((?!_next/|icons/|favicon.ico|manifest.webmanifest|sw.js|.*\\.(?:png|svg|ico)$).*)"],
};
