import { NextResponse, type NextRequest } from "next/server";

// Fast cookie-presence check only. Real session validation happens in requireUser() on the server.
const PROTECTED = ["/dashboard", "/interviews", "/buy", "/profile"];

export function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  if (PROTECTED.some((p) => pathname === p || pathname.startsWith(`${p}/`)) && !req.cookies.has("dragon_session")) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/interviews/:path*", "/buy/:path*", "/profile/:path*"],
};
