import Link from "next/link";
import { ArrowRight, CalendarClock, Inbox, TrendingUp } from "lucide-react";
import { PageHeader } from "@/components/admin/page-header";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { requireAdmin } from "@/lib/auth";
import { getDashboardStats } from "@/lib/data/appointments";
import { APPOINTMENT_STATUSES } from "@/lib/validation/appointment";

export default async function AdminOverviewPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const ctx = await requireAdmin();
  const { data: clinic } = await ctx.supabase.from("clinics").select("timezone").eq("id", ctx.clinicId).single();
  const stats = await getDashboardStats(ctx, clinic?.timezone ?? "Asia/Kolkata");
  const { error } = await searchParams;

  return (
    <>
      <PageHeader title="Overview" description="Appointment requests for your clinic." />
      {error === "forbidden" ? (
        <p role="alert" className="mb-6 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          Your role does not have access to that page.
        </p>
      ) : null}

      <section aria-labelledby="totals-heading">
        <h2 id="totals-heading" className="sr-only">
          Totals by status
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-6">
          <Card className="col-span-2 p-5 md:col-span-1">
            <p className="text-muted text-sm font-medium">Total enquiries</p>
            <p className="font-display text-navy-900 mt-2 text-3xl font-semibold tabular-nums">{stats.total}</p>
          </Card>
          {APPOINTMENT_STATUSES.map((s) => (
            <Link key={s} href={`/admin/appointments?status=${s}`} className="rounded-[var(--radius-card)] focus-visible:outline-2">
              <Card className="h-full p-5 transition-shadow hover:shadow-[var(--shadow-raised)]">
                <StatusBadge status={s} />
                <p className="font-display text-navy-900 mt-3 text-3xl font-semibold tabular-nums">{stats.counts[s]}</p>
              </Card>
            </Link>
          ))}
        </div>
      </section>

      <section aria-labelledby="activity-heading" className="mt-8">
        <h2 id="activity-heading" className="mb-3 font-sans text-base font-semibold">
          Activity
        </h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <Card className="flex items-center gap-4 p-5">
            <Inbox className="size-8 text-teal-600" aria-hidden="true" />
            <div>
              <p className="font-display text-2xl font-semibold tabular-nums">{stats.last24h}</p>
              <p className="text-muted text-sm">received in the last 24 hours</p>
            </div>
          </Card>
          <Card className="flex items-center gap-4 p-5">
            <TrendingUp className="size-8 text-teal-600" aria-hidden="true" />
            <div>
              <p className="font-display text-2xl font-semibold tabular-nums">
                {stats.last7d} <span className="text-muted text-base font-normal">/ {stats.last30d}</span>
              </p>
              <p className="text-muted text-sm">received in the last 7 / 30 days</p>
            </div>
          </Card>
          <Card className="flex items-center gap-4 p-5">
            <CalendarClock className="size-8 text-teal-600" aria-hidden="true" />
            <div>
              <p className="font-display text-2xl font-semibold tabular-nums">{stats.upcomingWeek}</p>
              <p className="text-muted text-sm">open requests for the next 7 days</p>
            </div>
          </Card>
        </div>
      </section>

      <div className="mt-8">
        <Link
          href="/admin/appointments?status=NEW"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700 hover:text-teal-800"
        >
          Review new requests
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
    </>
  );
}
