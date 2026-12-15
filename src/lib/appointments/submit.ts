import "server-only";
import { createAppointmentSchema } from "@/lib/validation/appointment";
import { createSupabasePublicClient } from "@/lib/supabase/public";
import { getClinic } from "@/lib/data/clinic";
import { getEnv } from "@/lib/env";

export const MIN_FILL_TIME_MS = 3000;
export const DUPLICATE_WINDOW_MINUTES = 15;

export type SubmitResult =
  { ok: true; duplicate: boolean } | { ok: false; status: number; error: string; fieldErrors?: Record<string, string> };

const GENERIC_ERROR = "Something went wrong. Please try again or contact the clinic directly.";
const RATE_LIMITED = "Too many requests. Please wait a few minutes or call the clinic directly.";

/**
 * Validates and stores a public appointment enquiry.
 * SECURITY:
 * - the clinic comes from server configuration (CLINIC_SLUG), never the request.
 * - the insert happens in the database function submit_appointment(), which
 *   validates again, forces status NEW, checks the service belongs to the
 *   clinic, rejects duplicates and applies per-IP, per-phone and per-clinic
 *   limits. No service-role key is involved.
 */
export async function submitAppointment(body: unknown, clientKey: string, now: Date = new Date()): Promise<SubmitResult> {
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

  const supabase = createSupabasePublicClient();
  const { data: outcome, error } = await supabase.rpc("submit_appointment", {
    p_clinic_slug: env.CLINIC_SLUG,
    p_patient_name: data.patientName,
    p_phone: data.phone,
    p_email: data.email ?? "",
    p_service_id: data.serviceId,
    p_preferred_date: data.preferredDate,
    p_preferred_time: data.preferredTime,
    p_message: data.message ?? "",
    p_client_key: clientKey.slice(0, 200),
  });
  if (error) {
    // Do not log patient details; the error code is enough to investigate.
    console.error("[appointments] submit failed", { code: error.code });
    return { ok: false, status: 500, error: GENERIC_ERROR };
  }

  switch (outcome) {
    case "created":
      return { ok: true, duplicate: false };
    case "duplicate":
      return { ok: true, duplicate: true };
    case "rate_limited":
      return { ok: false, status: 429, error: RATE_LIMITED };
    case "invalid_service":
      return {
        ok: false,
        status: 400,
        error: "Please check the highlighted fields.",
        fieldErrors: { serviceId: "Please choose a treatment." },
      };
    case "invalid":
      return { ok: false, status: 400, error: "Please check the highlighted fields." };
    default:
      console.error("[appointments] unexpected outcome");
      return { ok: false, status: 500, error: GENERIC_ERROR };
  }
}
