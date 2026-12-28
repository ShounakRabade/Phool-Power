import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/lib/env";

const open = ["/login", "/forgot-password", "/auth/confirm", "/offline"];

// Refreshes the session cookie and sends signed-out visitors to the login page.
// This is a convenience, not the lock: every query is also checked by the database.
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const supabase = createServerClient(env.url, env.key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(all) {
        all.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        all.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  const { data } = await supabase.auth.getClaims();
  const path = request.nextUrl.pathname;
  const isOpen = open.some((p) => path === p);
  if (!data?.claims && !isOpen) return redirect(path === "/" ? "/login" : `/login?next=${encodeURIComponent(path)}`);
  if (data?.claims && path === "/login" && !request.nextUrl.searchParams.has("denied")) return redirect("/");
  return response;

  function redirect(to: string) {
    const r = NextResponse.redirect(new URL(to, request.url));
    response.cookies.getAll().forEach((c) => r.cookies.set(c));
    return r;
  }
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|sw.js|manifest.webmanifest|icons/|icon.svg|favicon.ico).*)"],
};
