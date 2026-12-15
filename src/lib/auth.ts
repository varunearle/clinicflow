import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";

export type ClinicRole = Database["public"]["Enums"]["clinic_role"];

export type AdminContext = {
  userId: string;
  email: string | null;
  clinicId: string;
  clinicName: string;
  role: ClinicRole;
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>;
};

const ROLE_RANK: Record<ClinicRole, number> = { STAFF: 1, ADMIN: 2, OWNER: 3 };

export function roleAtLeast(role: ClinicRole, minimum: ClinicRole): boolean {
  return ROLE_RANK[role] >= ROLE_RANK[minimum];
}

/**
 * SECURITY: the single entry point for admin authorization.
 * - Verifies the session with Supabase Auth on the server (getUser() validates
 *   the JWT with the auth server; it does not trust the cookie blindly).
 * - Loads the caller's clinic membership from the database (never from the
 *   browser). The clinic id used for all later queries comes from here.
 * RLS enforces the same rules again in the database.
 * Cached per request so layout and page share one lookup.
 */
export const getAdminContext = cache(async function getAdminContext(): Promise<AdminContext | null> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) return null;

  const { data: membership } = await supabase
    .from("clinic_users")
    .select("clinic_id, role, clinics(name)")
    .eq("user_id", user.id)
    .order("created_at")
    .limit(1)
    .maybeSingle();
  if (!membership) return null;

  return {
    userId: user.id,
    email: user.email ?? null,
    clinicId: membership.clinic_id,
    clinicName: membership.clinics?.name ?? "Clinic",
    role: membership.role,
    supabase,
  };
});

/** For pages: redirects to the login page when there is no valid membership. */
export async function requireAdmin(minimumRole: ClinicRole = "STAFF"): Promise<AdminContext> {
  const ctx = await getAdminContext();
  if (!ctx) redirect("/admin/login");
  if (!roleAtLeast(ctx.role, minimumRole)) redirect("/admin?error=forbidden");
  return ctx;
}
