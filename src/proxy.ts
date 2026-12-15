import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { supabaseAnonKey, supabaseUrl as getSupabaseUrl } from "@/lib/config";

/**
 * Runs before every page request:
 * 1. Builds a per-request nonce-based Content-Security-Policy (no
 *    'unsafe-inline' scripts).
 * 2. For /admin routes, refreshes the Supabase session cookie and sends
 *    unauthenticated visitors to the login page. This is a convenience only:
 *    every admin page and action verifies the session and clinic membership
 *    again on the server, and RLS enforces it in the database.
 */
const PUBLIC_ADMIN_PATHS = ["/admin/login", "/admin/forgot-password"];

function buildCsp(nonce: string): string {
  const isDev = process.env.NODE_ENV === "development";
  const supabaseUrl = getSupabaseUrl();
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    // Inline style attributes are used by next/image and motion; no inline scripts are allowed.
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: https://images.unsplash.com ${supabaseUrl}`.trim(),
    "font-src 'self'",
    `connect-src 'self'${isDev ? " ws:" : ""}`,
    "frame-src https://www.google.com",
    "frame-ancestors 'none'",
    "form-action 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    ...(isDev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}

export async function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = buildCsp(nonce);

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  let response = NextResponse.next({ request: { headers: requestHeaders } });

  const { pathname } = request.nextUrl;
  const url = getSupabaseUrl();
  const key = supabaseAnonKey();

  if (pathname.startsWith("/admin") && url && key) {
    const supabase = createServerClient(url, key, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request: { headers: requestHeaders } });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    });
    // getClaims() refreshes an expired session and verifies the JWT signature
    // (locally when the project uses asymmetric signing keys). Pages and
    // actions still call getUser() + a membership lookup before showing data.
    const { data: claimsData } = await supabase.auth.getClaims();
    const user = claimsData?.claims?.sub ? claimsData.claims : null;

    const isPublicAdminPath = PUBLIC_ADMIN_PATHS.some((p) => pathname === p);
    if (!user && !isPublicAdminPath) {
      const redirect = NextResponse.redirect(new URL("/admin/login", request.url));
      redirect.headers.set("Content-Security-Policy", csp);
      return redirect;
    }
    response.headers.set("Cache-Control", "private, no-store");
  }

  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  matcher: [
    {
      source: "/((?!api|_next/static|_next/image|favicon.ico|icon.svg|robots.txt|sitemap.xml).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
