import { NextResponse } from "next/server";

// Security headers (Build Spec Section 9.4) apply to every response.
// Session/role enforcement happens server-side in route handlers and
// server actions (requireRole()) — proxy alone is not trusted for that,
// per Section 9.2. (Next.js 16 renamed "middleware" to "proxy".)
export function proxy() {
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
