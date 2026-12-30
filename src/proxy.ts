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

  // Content-Security-Policy (Build Spec Section 9.4). No nonce: this app
  // uses Cache Components/PPR across the storefront (next.config.ts), and
  // Next.js's own docs say nonce-based CSP forces every page to dynamic
  // rendering, which is incompatible with PPR. The `script-src`/`style-src`
  // 'unsafe-inline' below is the documented non-nonce fallback — a real
  // tradeoff, not an oversight (see docs/ADDENDA.md's Milestone 9 section).
  // Razorpay Checkout needs checkout.razorpay.com/api.razorpay.com/
  // cdn.razorpay.com (confirmed by a live-traffic capture, not Razorpay's
  // own docs — no authoritative CSP list was found; verify against
  // Razorpay's integration docs once a real test/live account exists, and
  // narrow this wildcard then). GA4 is not configured (no measurement ID),
  // so no Google Analytics origins are allowed yet.
  const cspDirectives = [
    "default-src 'self'",
    // 'unsafe-eval' only outside production: React dev mode uses eval() for
    // debugging (stack reconstruction), and never in production builds —
    // adding it unconditionally would needlessly weaken the real CSP.
    process.env.NODE_ENV === "production"
      ? "script-src 'self' 'unsafe-inline' https://*.razorpay.com"
      : "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://*.razorpay.com",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://res.cloudinary.com https://placehold.co https://*.razorpay.com",
    "font-src 'self' data:",
    "connect-src 'self' https://*.razorpay.com",
    "frame-src https://*.razorpay.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ];
  if (process.env.NODE_ENV === "production") {
    cspDirectives.push("upgrade-insecure-requests");
  }
  response.headers.set("Content-Security-Policy", cspDirectives.join("; "));

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
