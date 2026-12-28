import { NextRequest, NextResponse } from "next/server";

const ADMIN_SESSION_COOKIE = "__Host-admin-session";

// Security headers (Build Spec Section 9.4) apply to every response.
// Session/role enforcement happens server-side in route handlers and
// server actions (requireRole()) — proxy alone is not trusted for that,
// per Section 9.2. (Next.js 16 renamed "middleware" to "proxy".)
//
// One fast-path exception: with Cache Components, a redirect() called
// deep in a streamed admin page (after the response has already started)
// degrades to a client-side-only redirect (a NEXT_REDIRECT digest the
// browser's JS resolves) rather than a real HTTP 3xx — fine for a real
// browser, but it means a request with no session cookie at all would
// otherwise momentarily render nothing without JS. Checking for the
// cookie's mere presence here (never its validity — that still requires
// a DB lookup, done server-side) lets the common "not signed in at all"
// case get a real redirect at the edge instead.
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (
    pathname.startsWith("/admin") &&
    pathname !== "/admin/login" &&
    !request.cookies.has(ADMIN_SESSION_COOKIE)
  ) {
    return NextResponse.redirect(new URL("/admin/login", request.url));
  }

  const response = NextResponse.next();

  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set(
    "Permissions-Policy",
    "camera=(self), microphone=(), geolocation=()",
  );
  if (process.env.NODE_ENV === "production") {
    response.headers.set(
      "Strict-Transport-Security",
      "max-age=63072000; includeSubDomains; preload",
    );
  }

  // Content-Security-Policy is added in Milestone 9 (hardening), once every
  // external source is known (Razorpay Checkout, Cloudinary, GA, Resend
  // tracking pixels) — setting it early risks silently breaking Razorpay.

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
