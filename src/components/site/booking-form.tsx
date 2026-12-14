"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, Loader2, AlertCircle } from "lucide-react";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { createAppointmentSchema, MAX_BOOKING_DAYS_AHEAD, PREFERRED_TIMES, PREFERRED_TIME_LABELS } from "@/lib/validation/appointment";
import { addDays, todayInTimeZone } from "@/lib/dates";

type ServiceOption = { id: string; name: string; slug: string };
type Errors = Partial<Record<string, string>>;

export function BookingForm({
  services,
  timeZone,
  allowInternational,
  initialServiceSlug,
  clinicName,
}: {
  services: ServiceOption[];
  timeZone: string;
  allowInternational: boolean;
  initialServiceSlug?: string;
  clinicName: string;
}) {
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const startedAt = useRef<number>(0);
  useEffect(() => {
    startedAt.current = Date.now();
  }, []);
  const inFlight = useRef(false);
  const today = useMemo(() => todayInTimeZone(timeZone), [timeZone]);
  const maxDate = useMemo(() => addDays(today, MAX_BOOKING_DAYS_AHEAD), [today]);
  const initialServiceId = services.find((s) => s.slug === initialServiceSlug)?.id ?? "";

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return; // prevent accidental double submission
    setFormError(null);

    const fd = new FormData(event.currentTarget);
    const payload = {
      patientName: String(fd.get("patientName") ?? ""),
      phone: String(fd.get("phone") ?? ""),
      email: String(fd.get("email") ?? ""),
      serviceId: String(fd.get("serviceId") ?? ""),
      preferredDate: String(fd.get("preferredDate") ?? ""),
      preferredTime: String(fd.get("preferredTime") ?? ""),
      message: String(fd.get("message") ?? ""),
      consent: fd.get("consent") === "on",
      website: String(fd.get("website") ?? ""),
      formStartedAt: startedAt.current || undefined,
    };

    // Client-side validation for usability; the server validates again.
    const parsed = createAppointmentSchema({ timeZone, allowInternational }).safeParse(payload);
    if (!parsed.success) {
      const next: Errors = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0]);
        next[key] ??= issue.message;
      }
      setErrors(next);
      const first = Object.keys(next)[0];
      if (first) document.getElementById(first)?.focus();
      return;
    }
    setErrors({});
    inFlight.current = true;
    setSubmitting(true);
    try {
      const res = await fetch("/api/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = (await res.json().catch(() => null)) as { ok?: boolean; error?: string; fieldErrors?: Errors } | null;
      if (res.ok && body?.ok) {
        setDone(true);
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      if (body?.fieldErrors) setErrors(body.fieldErrors);
      setFormError(body?.error ?? "We could not send your request. Please try again.");
    } catch {
      setFormError("We could not reach the server. Check your connection and try again.");
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <div role="status" className="rounded-[var(--radius-card)] border border-teal-200 bg-teal-50 p-6 sm:p-8">
        <CheckCircle2 className="size-8 text-teal-700" aria-hidden="true" />
        <h2 className="mt-4 text-2xl font-semibold">Request received</h2>
        <p className="text-navy-800 mt-2 leading-relaxed">
          Thank you. Your appointment request has been sent to {clinicName}. <strong>This is not yet a confirmed booking.</strong> The
          clinic will contact you to confirm availability and a time.
        </p>
        <Link href="/" className="mt-6 inline-block text-sm font-semibold text-teal-800 underline underline-offset-4">
          Back to the home page
        </Link>
      </div>
    );
  }

  const describedBy = (id: string, hint?: boolean) => (errors[id] ? `${id}-error` : hint ? `${id}-hint` : undefined);

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5" aria-describedby={formError ? "form-error" : undefined}>
      {formError ? (
        <div id="form-error" role="alert" className="flex gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {formError}
        </div>
      ) : null}

      <Field id="patientName" label="Full name" required error={errors.patientName}>
        <Input
          id="patientName"
          name="patientName"
          autoComplete="name"
          maxLength={100}
          required
          aria-invalid={!!errors.patientName}
          aria-describedby={describedBy("patientName")}
        />
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          id="phone"
          label="Phone number"
          required
          error={errors.phone}
          hint={allowInternational ? "10-digit mobile number, or international with +country code" : "10-digit mobile number"}
        >
          <Input
            id="phone"
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            maxLength={25}
            required
            aria-invalid={!!errors.phone}
            aria-describedby={describedBy("phone", true)}
          />
        </Field>
        <Field id="email" label="Email address" error={errors.email}>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            maxLength={254}
            aria-invalid={!!errors.email}
            aria-describedby={describedBy("email")}
          />
        </Field>
      </div>

      <Field id="serviceId" label="Treatment" required error={errors.serviceId}>
        <Select
          id="serviceId"
          name="serviceId"
          defaultValue={initialServiceId}
          required
          aria-invalid={!!errors.serviceId}
          aria-describedby={describedBy("serviceId")}
        >
          <option value="" disabled>
            Choose a treatment
          </option>
          {services.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </Select>
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="preferredDate" label="Preferred date" required error={errors.preferredDate}>
          <Input
            id="preferredDate"
            name="preferredDate"
            type="date"
            min={today}
            max={maxDate}
            required
            aria-invalid={!!errors.preferredDate}
            aria-describedby={describedBy("preferredDate")}
          />
        </Field>
        <Field id="preferredTime" label="Preferred time" required error={errors.preferredTime}>
          <Select
            id="preferredTime"
            name="preferredTime"
            defaultValue=""
            required
            aria-invalid={!!errors.preferredTime}
            aria-describedby={describedBy("preferredTime")}
          >
            <option value="" disabled>
              Choose a time of day
            </option>
            {PREFERRED_TIMES.map((t) => (
              <option key={t} value={t}>
                {PREFERRED_TIME_LABELS[t]}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <Field
        id="message"
        label="Anything we should know?"
        error={errors.message}
        hint="Please do not include detailed medical history here."
      >
        <Textarea
          id="message"
          name="message"
          maxLength={1000}
          rows={4}
          aria-invalid={!!errors.message}
          aria-describedby={describedBy("message", true)}
        />
      </Field>

      {/* Honeypot for bots: hidden from people and assistive technology. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="website">Leave this field empty</label>
        <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <div className="space-y-1.5">
        <div className="bg-surface flex gap-3 rounded-lg p-4">
          <input
            id="consent"
            name="consent"
            type="checkbox"
            required
            className="border-navy-300 mt-1 size-4 shrink-0 rounded accent-teal-700"
            aria-invalid={!!errors.consent}
            aria-describedby={errors.consent ? "consent-error" : undefined}
          />
          <label htmlFor="consent" className="text-navy-800 text-sm leading-relaxed">
            I agree that {clinicName} may use these details to contact me about this appointment request, as described in the{" "}
            <Link href="/privacy" className="font-semibold text-teal-800 underline underline-offset-2" target="_blank">
              privacy notice
            </Link>
            .
          </label>
        </div>
        {errors.consent ? (
          <p id="consent-error" role="alert" className="text-sm text-red-700">
            {errors.consent}
          </p>
        ) : null}
      </div>

      <Button type="submit" variant="secondary" size="lg" className="w-full sm:w-auto" disabled={submitting} aria-busy={submitting}>
        {submitting ? <Loader2 className="size-5 animate-spin" aria-hidden="true" /> : null}
        {submitting ? "Sending request..." : "Send appointment request"}
      </Button>
      <p className="text-muted text-xs">
        Submitting this form does not confirm a booking. The clinic will call you to confirm availability.
      </p>
    </form>
  );
}
