import { NextResponse, type NextRequest } from "next/server";

/**
 * Optimistic check only: no staff cookie → send to the PIN screen.
 * The real check (signature, role, active account) happens in each page and action.
 */
export function proxy(request: NextRequest) {
  if (!request.cookies.has("lng_staff")) {
    const url = new URL("/login", request.url);
    url.searchParams.set("next", request.nextUrl.pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/kitchen/:path*", "/admin/:path*", "/account"],
};
