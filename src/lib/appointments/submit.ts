import "server-only";
import { createHash } from "node:crypto";
import { createAppointmentSchema } from "@/lib/validation/appointment";
import { createSupabaseServiceClient } from "@/lib/supabase/admin";
import { getClinic } from "@/lib/data/clinic";
import { getEnv } from "@/lib/env";

export const MIN_FILL_TIME_MS = 3000;
export const DUPLICATE_WINDOW_MINUTES = 15;

export type SubmitResult =
  { ok: true; duplicate: boolean } | { ok: false; status: number; error: string; fieldErrors?: Record<string, string> };

/**
 * Validates and stores a public appointment enquiry.
 * SECURITY:
 * - clinic_id comes from server configuration (CLINIC_SLUG), never the request.
 * - status is always NEW; admin-only columns cannot be set (strict schema).
 * - the service must belong to this clinic and be active.
 * - uses the service-role client only for this single insert.
 */
export async function submitAppointment(body: unknown, now: Date = new Date()): Promise<SubmitResult> {
  const env = getEnv();
  const clinic = await getClinic();
  const schema = createAppointmentSchema({ timeZone: clinic.timezone, allowInternational: env.ALLOW_INTERNATIONAL_PHONES, now });

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      if (!fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return { ok: false, status: 400, error: "Please check the highlighted fields.", fieldErrors };
  }
  const data = parsed.data;

  // Spam protection: honeypot must be empty and the form must not be submitted instantly.
  if (data.website && data.website.trim() !== "") {
    return { ok: false, status: 400, error: "We could not submit your request. Please try again." };
  }
  if (data.formStartedAt && now.getTime() - data.formStartedAt < MIN_FILL_TIME_MS) {
    return { ok: false, status: 400, error: "We could not submit your request. Please try again." };
  }

  const supabase = createSupabaseServiceClient();

  const { data: service, error: serviceError } = await supabase
    .from("services")
    .select("id")
    .eq("id", data.serviceId)
    .eq("clinic_id", clinic.id)
    .eq("is_active", true)
    .maybeSingle();
  if (serviceError) {
    console.error("[appointments] service lookup failed", { code: serviceError.code });
    return { ok: false, status: 500, error: "Something went wrong. Please try again or contact the clinic directly." };
  }
  if (!service) {
    return {
      ok: false,
      status: 400,
      error: "Please check the highlighted fields.",
      fieldErrors: { serviceId: "Please choose a treatment." },
    };
  }

  // Duplicate protection: same clinic + phone + date + treatment within a short window.
  const fingerprint = createHash("sha256").update([clinic.id, data.phone, data.preferredDate, data.serviceId].join("|")).digest("hex");
  const since = new Date(now.getTime() - DUPLICATE_WINDOW_MINUTES * 60_000).toISOString();
  const { data: existing, error: dupError } = await supabase
    .from("appointments")
    .select("id")
    .eq("submission_fingerprint", fingerprint)
    .gte("created_at", since)
    .limit(1);
  if (dupError) {
    console.error("[appointments] duplicate check failed", { code: dupError.code });
    return { ok: false, status: 500, error: "Something went wrong. Please try again or contact the clinic directly." };
  }
  if (existing && existing.length > 0) {
    return { ok: true, duplicate: true };
  }

  const { error: insertError } = await supabase.from("appointments").insert({
    clinic_id: clinic.id,
    patient_name: data.patientName,
    phone: data.phone,
    email: data.email,
    service_id: data.serviceId,
    preferred_date: data.preferredDate,
    preferred_time: data.preferredTime,
    message: data.message,
    status: "NEW",
    consent_at: now.toISOString(),
    submission_fingerprint: fingerprint,
  });
  if (insertError) {
    // Do not log patient details; the error code is enough to investigate.
    console.error("[appointments] insert failed", { code: insertError.code });
    return { ok: false, status: 500, error: "Something went wrong. Please try again or contact the clinic directly." };
  }
  return { ok: true, duplicate: false };
}
