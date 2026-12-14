import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Mail, MessageCircle, Phone } from "lucide-react";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { DeleteAppointment, NotesForm, StatusControl } from "@/components/admin/appointment-controls";
import { requireAdmin, roleAtLeast } from "@/lib/auth";
import { getAppointment } from "@/lib/data/appointments";
import { formatDisplayDate } from "@/lib/dates";
import { PREFERRED_TIME_LABELS } from "@/lib/validation/appointment";
import { buildTelLink, buildWhatsAppLink } from "@/lib/whatsapp";

export default async function AppointmentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireAdmin();
  const { id } = await params;
  const appt = await getAppointment(ctx, id);
  if (!appt) notFound();

  const tel = buildTelLink(appt.phone);
  const wa = buildWhatsAppLink(appt.phone, null);
  const fmt = (iso: string) => new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });

  return (
    <>
      <Link
        href="/admin/appointments"
        className="text-navy-600 hover:text-navy-900 mb-4 inline-flex items-center gap-1.5 text-sm font-medium"
      >
        <ArrowLeft className="size-4" aria-hidden="true" /> All appointments
      </Link>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold sm:text-3xl">{appt.patient_name}</h1>
          <p className="text-muted mt-1 text-sm">Received {fmt(appt.created_at)}</p>
        </div>
        <StatusBadge status={appt.status} />
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="p-5 sm:p-6 lg:col-span-2">
          <h2 className="font-sans text-base font-semibold">Request details</h2>
          <dl className="mt-4 grid gap-x-6 gap-y-4 sm:grid-cols-2">
            <div>
              <dt className="text-muted text-xs font-medium uppercase">Treatment</dt>
              <dd className="text-navy-900 mt-1">{appt.services?.name ?? "Not specified"}</dd>
            </div>
            <div>
              <dt className="text-muted text-xs font-medium uppercase">Preferred date and time</dt>
              <dd className="text-navy-900 mt-1">
                {formatDisplayDate(appt.preferred_date)},{" "}
                {PREFERRED_TIME_LABELS[appt.preferred_time as keyof typeof PREFERRED_TIME_LABELS] ?? appt.preferred_time}
              </dd>
            </div>
            <div>
              <dt className="text-muted text-xs font-medium uppercase">Phone</dt>
              <dd className="text-navy-900 mt-1 tabular-nums">{appt.phone}</dd>
            </div>
            <div>
              <dt className="text-muted text-xs font-medium uppercase">Email</dt>
              <dd className="text-navy-900 mt-1 break-all">{appt.email ?? "Not provided"}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-muted text-xs font-medium uppercase">Message from patient</dt>
              {/* Rendered as plain text: React escapes it, so submitted HTML/script cannot execute. */}
              <dd className="text-navy-900 mt-1 whitespace-pre-wrap">{appt.message ?? "No message"}</dd>
            </div>
            <div>
              <dt className="text-muted text-xs font-medium uppercase">Privacy notice accepted</dt>
              <dd className="text-navy-900 mt-1">{fmt(appt.consent_at)}</dd>
            </div>
            <div>
              <dt className="text-muted text-xs font-medium uppercase">Last updated</dt>
              <dd className="text-navy-900 mt-1">{fmt(appt.updated_at)}</dd>
            </div>
          </dl>
          <div className="border-border mt-6 flex flex-wrap gap-2 border-t pt-5">
            {tel ? (
              <a
                href={tel}
                className="border-navy-200 text-navy-800 hover:bg-navy-50 inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium"
              >
                <Phone className="size-4" aria-hidden="true" /> Call patient
              </a>
            ) : null}
            {wa ? (
              <a
                href={wa}
                target="_blank"
                rel="noopener noreferrer"
                className="border-navy-200 text-navy-800 hover:bg-navy-50 inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium"
              >
                <MessageCircle className="size-4" aria-hidden="true" /> Open WhatsApp chat
              </a>
            ) : null}
            {appt.email ? (
              <a
                href={`mailto:${appt.email}`}
                className="border-navy-200 text-navy-800 hover:bg-navy-50 inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium"
              >
                <Mail className="size-4" aria-hidden="true" /> Email patient
              </a>
            ) : null}
          </div>
        </Card>

        <div className="space-y-5">
          <Card className="p-5 sm:p-6">
            <StatusControl appointmentId={appt.id} status={appt.status} />
          </Card>
          <Card className="p-5 sm:p-6">
            <NotesForm appointmentId={appt.id} notes={appt.admin_notes} />
          </Card>
          {roleAtLeast(ctx.role, "ADMIN") ? (
            <div className="flex justify-end">
              <DeleteAppointment appointmentId={appt.id} patientName={appt.patient_name} />
            </div>
          ) : null}
        </div>
      </div>
    </>
  );
}
