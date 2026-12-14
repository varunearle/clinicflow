import { z } from "zod";
import { normalizePhone } from "@/lib/phone";
import { addDays, isValidIsoDate, todayInTimeZone } from "@/lib/dates";

export const PREFERRED_TIMES = ["MORNING", "AFTERNOON", "EVENING"] as const;
export const PREFERRED_TIME_LABELS: Record<(typeof PREFERRED_TIMES)[number], string> = {
  MORNING: "Morning (before 12 pm)",
  AFTERNOON: "Afternoon (12 pm to 4 pm)",
  EVENING: "Evening (after 4 pm)",
};
export const MAX_BOOKING_DAYS_AHEAD = 180;

/** Removes control characters and collapses whitespace. Output is rendered as text, never HTML. */
export function sanitizeText(value: string): string {
  return value
    .normalize("NFKC")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F​-‏‪-‮⁦-⁩]/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

const nameRegex = /^[\p{L}\p{M}][\p{L}\p{M}\s.'-]*$/u;

/**
 * Appointment enquiry schema. Shared by the client form (usability) and the
 * server endpoint (authoritative). Options let the server inject the clinic's
 * timezone and phone policy.
 */
export function createAppointmentSchema(opts: { timeZone: string; allowInternational: boolean; now?: Date }) {
  const today = todayInTimeZone(opts.timeZone, opts.now);
  const maxDate = addDays(today, MAX_BOOKING_DAYS_AHEAD);

  return z.strictObject({
    patientName: z
      .string()
      .transform(sanitizeText)
      .pipe(
        z
          .string()
          .min(2, "Please enter your full name.")
          .max(100, "Name must be 100 characters or fewer.")
          .regex(nameRegex, "Name can only contain letters, spaces, dots, apostrophes and hyphens."),
      ),
    phone: z
      .string()
      .max(25, "Please enter a valid phone number.")
      .transform((v, ctx) => {
        const normalized = normalizePhone(v, opts.allowInternational);
        if (!normalized) {
          ctx.addIssue({
            code: "custom",
            message: opts.allowInternational
              ? "Enter a 10-digit Indian mobile number, or an international number starting with +."
              : "Enter a valid 10-digit Indian mobile number.",
          });
          return z.NEVER;
        }
        return normalized;
      }),
    email: z
      .string()
      .trim()
      .max(254)
      .transform((v) => v.toLowerCase())
      .pipe(z.union([z.literal(""), z.email("Please enter a valid email address.")]))
      .optional()
      .transform((v) => (v ? v : null)),
    serviceId: z.uuid("Please choose a treatment."),
    preferredDate: z
      .string()
      .refine(isValidIsoDate, "Please choose a valid date.")
      .refine((v) => v >= today, "Please choose today or a future date.")
      .refine((v) => v <= maxDate, `Please choose a date within the next ${MAX_BOOKING_DAYS_AHEAD} days.`),
    preferredTime: z.enum(PREFERRED_TIMES, "Please choose a preferred time."),
    message: z
      .string()
      .max(1000, "Message must be 1000 characters or fewer.")
      .transform(sanitizeText)
      .optional()
      .transform((v) => (v ? v : null)),
    consent: z.literal(true, "Please confirm you have read the privacy notice."),
    // Spam protection: hidden field that must stay empty, and the time the form was rendered.
    website: z.string().max(200).optional(),
    formStartedAt: z.number().int().positive().optional(),
  });
}

export type AppointmentInput = z.input<ReturnType<typeof createAppointmentSchema>>;
export type AppointmentData = z.output<ReturnType<typeof createAppointmentSchema>>;

export const APPOINTMENT_STATUSES = ["NEW", "CONTACTED", "CONFIRMED", "COMPLETED", "CANCELLED"] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export const statusUpdateSchema = z.strictObject({
  appointmentId: z.uuid(),
  status: z.enum(APPOINTMENT_STATUSES),
});

export const notesUpdateSchema = z.strictObject({
  appointmentId: z.uuid(),
  notes: z.string().max(4000, "Notes must be 4000 characters or fewer.").transform(sanitizeText),
});
