import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";

// Allowlisted redirect targets after verifying an email link (prevents open redirects).
const ALLOWED_NEXT = new Set(["/admin", "/admin/reset-password"]);
const ALLOWED_TYPES = new Set<EmailOtpType>(["recovery", "invite", "email", "email_change"]);

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const nextParam = searchParams.get("next") ?? "/admin";
  const next = ALLOWED_NEXT.has(nextParam) ? nextParam : "/admin";

  // PKCE flow (Supabase's default email templates): exchange the one-time code.
  const code = searchParams.get("code");
  if (code) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, request.url));
  }

  // Token-hash flow (ClinicFlow's custom email templates).
  if (tokenHash && type && ALLOWED_TYPES.has(type)) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) {
      const target = type === "recovery" || type === "invite" ? "/admin/reset-password" : next;
      return NextResponse.redirect(new URL(target, request.url));
    }
  }
  return NextResponse.redirect(new URL("/admin/login?error=link", request.url));
}
