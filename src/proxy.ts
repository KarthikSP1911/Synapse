import { NextResponse, type NextRequest } from "next/server";
import { GUEST_COOKIE, SESSION_COOKIE } from "@/features/auth/lib/auth-constants";

/**
 * Optimistic gate: a request with no session cookie never reaches a page or API route. This only
 * checks that the cookie exists; every page and route still verifies it against the database
 * (`requireUser` / `getCurrentUser`), so a forged or expired cookie gets nothing.
 *
 * Guests (the guest cookie, no session) may load pages, which render their browser-only versions, but
 * never the API: they have no server-side data to read or write.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  // `/guest` is how a visitor with no cookie at all becomes a guest, so it must be reachable without one; the
  // password reset screens are for someone who cannot log in.
  const isAuthPage = ["/login", "/signup", "/guest", "/forgot-password", "/reset-password"].includes(pathname);
  if (isAuthPage || request.cookies.has(SESSION_COOKIE)) return NextResponse.next();

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  if (request.cookies.get(GUEST_COOKIE)?.value === "1") return NextResponse.next();
  const login = new URL("/login", request.url);
  if (pathname !== "/") login.searchParams.set("next", pathname + search);
  return NextResponse.redirect(login);
}

export const config = {
  // Everything except Next's static assets and files with an extension (icons, images).
  matcher: ["/((?!_next/static|_next/image|apple-icon|.*\\.[a-z0-9]+$).*)"],
};
