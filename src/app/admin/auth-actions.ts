"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { getEnv } from "@/lib/env";

export type AuthFormState = { error?: string; message?: string } | undefined;

const loginSchema = z.object({
  email: z.email().max(254),
  password: z.string().min(1).max(200),
});

const GENERIC_LOGIN_ERROR = "Email or password is incorrect.";

export async function loginAction(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const parsed = loginSchema.safeParse({ email: formData.get("email"), password: formData.get("password") });
  if (!parsed.success) return { error: GENERIC_LOGIN_ERROR };

  // Brute-force protection per IP (Supabase Auth applies its own limits too).
  const ip = getClientIp(await headers());
  if (!(await checkRateLimit("login", ip, 20, 900))) {
    return { error: "Too many sign-in attempts. Please wait 15 minutes and try again." };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error || !data.user) return { error: GENERIC_LOGIN_ERROR };

  // A valid Supabase account is not enough: the user must be provisioned as a clinic member.
  const { data: membership } = await supabase.from("clinic_users").select("id").eq("user_id", data.user.id).limit(1).maybeSingle();
  if (!membership) {
    await supabase.auth.signOut();
    return { error: GENERIC_LOGIN_ERROR };
  }
  redirect("/admin");
}

export async function logoutAction() {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/admin/login?signedOut=1");
}

const emailSchema = z.object({ email: z.email().max(254) });

export async function requestPasswordResetAction(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const parsed = emailSchema.safeParse({ email: formData.get("email") });
  // Same response whether or not the account exists (no account enumeration).
  const neutral = { message: "If an account exists for that email, a password reset link has been sent." };
  if (!parsed.success) return { error: "Please enter a valid email address." };

  const ip = getClientIp(await headers());
  if (!(await checkRateLimit("reset", ip, 5, 3600))) return neutral;

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${getEnv().NEXT_PUBLIC_SITE_URL}/auth/confirm?next=/admin/reset-password`,
  });
  if (error) console.error("[auth] reset request failed", { status: error.status });
  return neutral;
}

const newPasswordSchema = z
  .object({
    password: z
      .string()
      .min(10, "Use at least 10 characters.")
      .max(200)
      .regex(/[A-Za-z]/, "Include at least one letter.")
      .regex(/[0-9]/, "Include at least one number."),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { message: "Passwords do not match.", path: ["confirm"] });

export async function updatePasswordAction(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const parsed = newPasswordSchema.safeParse({ password: formData.get("password"), confirm: formData.get("confirm") });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid password." };

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Your session has expired. Request a new reset link." };

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    return {
      error:
        error.code === "same_password"
          ? "Choose a password different from your current one."
          : "Could not update the password. Please try again.",
    };
  }
  return { message: "Your password has been updated." };
}
