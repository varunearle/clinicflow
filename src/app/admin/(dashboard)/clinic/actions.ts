"use server";

import { revalidatePath } from "next/cache";
import { getAdminContext, roleAtLeast } from "@/lib/auth";
import { clinicSettingsSchema } from "@/lib/validation/clinic";

export type ClinicSettingsResult = { ok: true; message: string } | { ok: false; error: string; fieldErrors?: Record<string, string> };

/**
 * SECURITY: OWNER/ADMIN only, verified on the server. The clinic id comes from
 * the caller's membership (never from the form). The update runs with the
 * user's session, so RLS (clinics_admin_update) and column grants apply too.
 */
export async function updateClinicSettingsAction(input: unknown): Promise<ClinicSettingsResult> {
  const ctx = await getAdminContext();
  if (!ctx) return { ok: false, error: "Your session has expired. Please sign in again." };
  if (!roleAtLeast(ctx.role, "ADMIN")) return { ok: false, error: "Only clinic owners and admins can change clinic settings." };

  const parsed = clinicSettingsSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.join(".") || "form";
      if (!fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return { ok: false, error: "Please check the highlighted fields.", fieldErrors };
  }

  const { data, error } = await ctx.supabase.from("clinics").update(parsed.data).eq("id", ctx.clinicId).select("id");
  if (error) {
    console.error("[clinic] settings update failed", { code: error.code });
    return { ok: false, error: "Could not save the settings. Please try again." };
  }
  if (!data || data.length === 0) return { ok: false, error: "You do not have permission to change this clinic." };

  revalidatePath("/", "layout");
  return { ok: true, message: "Clinic settings saved. The public website now shows the new details." };
}
