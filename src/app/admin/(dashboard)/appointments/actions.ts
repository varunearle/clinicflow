"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getAdminContext, roleAtLeast } from "@/lib/auth";
import { notesUpdateSchema, statusUpdateSchema } from "@/lib/validation/appointment";

export type ActionResult = { ok: true; message: string } | { ok: false; error: string };

/**
 * SECURITY: every action re-verifies the session and membership on the server
 * and scopes the write to ctx.clinicId. The update runs as the signed-in user,
 * so RLS and column-level grants apply as a second layer.
 */
export async function updateStatusAction(input: { appointmentId: string; status: string }): Promise<ActionResult> {
  const ctx = await getAdminContext();
  if (!ctx) return { ok: false, error: "Your session has expired. Please sign in again." };
  const parsed = statusUpdateSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid status." };

  const { data, error } = await ctx.supabase
    .from("appointments")
    .update({ status: parsed.data.status })
    .eq("id", parsed.data.appointmentId)
    .eq("clinic_id", ctx.clinicId)
    .select("id");
  if (error) {
    console.error("[appointments] status update failed", { code: error.code });
    return { ok: false, error: "Could not update the status. Please try again." };
  }
  if (!data || data.length === 0) return { ok: false, error: "Appointment not found." };
  revalidatePath("/admin", "layout");
  return { ok: true, message: "Status updated." };
}

export async function updateNotesAction(input: { appointmentId: string; notes: string }): Promise<ActionResult> {
  const ctx = await getAdminContext();
  if (!ctx) return { ok: false, error: "Your session has expired. Please sign in again." };
  const parsed = notesUpdateSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid notes." };

  const { data, error } = await ctx.supabase
    .from("appointments")
    .update({ admin_notes: parsed.data.notes || null })
    .eq("id", parsed.data.appointmentId)
    .eq("clinic_id", ctx.clinicId)
    .select("id");
  if (error) {
    console.error("[appointments] notes update failed", { code: error.code });
    return { ok: false, error: "Could not save notes. Please try again." };
  }
  if (!data || data.length === 0) return { ok: false, error: "Appointment not found." };
  revalidatePath(`/admin/appointments/${parsed.data.appointmentId}`);
  return { ok: true, message: "Notes saved." };
}

const deleteSchema = z.strictObject({ appointmentId: z.uuid(), confirmation: z.literal("DELETE") });

export async function deleteAppointmentAction(input: { appointmentId: string; confirmation: string }): Promise<ActionResult> {
  const ctx = await getAdminContext();
  if (!ctx) return { ok: false, error: "Your session has expired. Please sign in again." };
  if (!roleAtLeast(ctx.role, "ADMIN")) return { ok: false, error: "Only clinic owners and admins can delete records." };
  const parsed = deleteSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Type DELETE to confirm." };

  const { data, error } = await ctx.supabase
    .from("appointments")
    .delete()
    .eq("id", parsed.data.appointmentId)
    .eq("clinic_id", ctx.clinicId)
    .select("id");
  if (error) {
    console.error("[appointments] delete failed", { code: error.code });
    return { ok: false, error: "Could not delete the record. Please try again." };
  }
  if (!data || data.length === 0) return { ok: false, error: "Appointment not found." };
  revalidatePath("/admin", "layout");
  redirect("/admin/appointments?deleted=1");
}
