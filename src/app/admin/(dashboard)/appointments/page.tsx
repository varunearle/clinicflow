import Link from "next/link";
import { ChevronLeft, ChevronRight, Search, Inbox } from "lucide-react";
import { PageHeader } from "@/components/admin/page-header";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/form";
import { Button, buttonClasses } from "@/components/ui/button";
import { StatusBadge, statusLabel } from "@/components/ui/status-badge";
import { requireAdmin } from "@/lib/auth";
import { listAppointments, listFiltersSchema, type ListFilters } from "@/lib/data/appointments";
import { APPOINTMENT_STATUSES, PREFERRED_TIME_LABELS } from "@/lib/validation/appointment";
import { formatDisplayDate } from "@/lib/dates";

function buildQuery(filters: ListFilters, page: number) {
  const p = new URLSearchParams();
  if (filters.q) p.set("q", filters.q);
  if (filters.status) p.set("status", filters.status);
  if (filters.from) p.set("from", filters.from);
  if (filters.to) p.set("to", filters.to);
  if (page > 1) p.set("page", String(page));
  const s = p.toString();
  return s ? `?${s}` : "";
}

export default async function AppointmentsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const ctx = await requireAdmin();
  const raw = await searchParams;
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;
  const filters = listFiltersSchema.parse({
    q: first(raw.q),
    status: first(raw.status),
    from: first(raw.from),
    to: first(raw.to),
    page: first(raw.page),
  });
  const { rows, total, page, pageCount } = await listAppointments(ctx, filters);
  const hasFilters = Boolean(filters.q || filters.status || filters.from || filters.to);

  return (
    <>
      <PageHeader
        title="Appointments"
        description={`${total} ${total === 1 ? "request" : "requests"}${hasFilters ? " match your filters" : ""}`}
      />
      {raw.deleted ? (
        <p role="status" className="mb-4 rounded-lg border border-teal-200 bg-teal-50 p-3 text-sm text-teal-900">
          The record was deleted.
        </p>
      ) : null}

      <Card className="mb-5 p-4">
        <form
          method="get"
          className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr_auto]"
          role="search"
          aria-label="Filter appointments"
        >
          <div>
            <label htmlFor="q" className="text-navy-700 mb-1 block text-xs font-medium">
              Search name or phone
            </label>
            <div className="relative">
              <Search className="text-navy-300 pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" aria-hidden="true" />
              <Input id="q" name="q" defaultValue={filters.q} maxLength={60} className="pl-9" placeholder="e.g. Priya or 98765" />
            </div>
          </div>
          <div>
            <label htmlFor="status" className="text-navy-700 mb-1 block text-xs font-medium">
              Status
            </label>
            <Select id="status" name="status" defaultValue={filters.status ?? ""}>
              <option value="">All statuses</option>
              {APPOINTMENT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {statusLabel(s)}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label htmlFor="from" className="text-navy-700 mb-1 block text-xs font-medium">
              Preferred date from
            </label>
            <Input id="from" name="from" type="date" defaultValue={filters.from} />
          </div>
          <div>
            <label htmlFor="to" className="text-navy-700 mb-1 block text-xs font-medium">
              Preferred date to
            </label>
            <Input id="to" name="to" type="date" defaultValue={filters.to} />
          </div>
          <div className="flex items-end gap-2">
            <Button type="submit" className="flex-1 lg:flex-none">
              Apply
            </Button>
            {hasFilters ? (
              <Link href="/admin/appointments" className={buttonClasses("ghost", "md")}>
                Clear
              </Link>
            ) : null}
          </div>
        </form>
      </Card>

      {rows.length === 0 ? (
        <Card className="flex flex-col items-center px-6 py-14 text-center">
          <Inbox className="text-navy-300 size-10" aria-hidden="true" />
          <p className="text-navy-900 mt-3 font-semibold">
            {hasFilters ? "No appointments match these filters" : "No appointment requests yet"}
          </p>
          <p className="text-muted mt-1 text-sm">
            {hasFilters ? "Try clearing or changing the filters." : "New requests from the website will appear here."}
          </p>
        </Card>
      ) : (
        <>
          {/* Desktop table */}
          <Card className="hidden overflow-hidden md:block">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Appointment requests</caption>
              <thead className="bg-surface text-navy-600 text-xs tracking-wide uppercase">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Patient
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Treatment
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Preferred
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Status
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Received
                  </th>
                </tr>
              </thead>
              <tbody className="divide-border divide-y">
                {rows.map((a) => (
                  <tr key={a.id} className="hover:bg-surface/60">
                    <td className="px-4 py-3">
                      <Link href={`/admin/appointments/${a.id}`} className="text-navy-900 font-semibold hover:text-teal-700">
                        {a.patient_name}
                      </Link>
                      <p className="text-muted text-xs tabular-nums">{a.phone}</p>
                    </td>
                    <td className="text-navy-700 px-4 py-3">{a.services?.name ?? "Not specified"}</td>
                    <td className="text-navy-700 px-4 py-3">
                      {formatDisplayDate(a.preferred_date)}
                      <p className="text-muted text-xs">
                        {PREFERRED_TIME_LABELS[a.preferred_time as keyof typeof PREFERRED_TIME_LABELS]?.split(" (")[0]}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={a.status} />
                    </td>
                    <td className="text-muted px-4 py-3 text-xs">
                      {new Date(a.created_at).toLocaleString("en-IN", {
                        dateStyle: "medium",
                        timeStyle: "short",
                        timeZone: "Asia/Kolkata",
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
          {/* Mobile cards */}
          <ul className="space-y-3 md:hidden">
            {rows.map((a) => (
              <li key={a.id}>
                <Link href={`/admin/appointments/${a.id}`} className="block">
                  <Card className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-navy-900 truncate font-semibold">{a.patient_name}</p>
                        <p className="text-muted text-xs tabular-nums">{a.phone}</p>
                      </div>
                      <StatusBadge status={a.status} />
                    </div>
                    <p className="text-navy-700 mt-2 text-sm">
                      {a.services?.name ?? "Not specified"} · {formatDisplayDate(a.preferred_date)}
                    </p>
                  </Card>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}

      {pageCount > 1 ? (
        <nav aria-label="Pagination" className="mt-5 flex items-center justify-between text-sm">
          {page > 1 ? (
            <Link href={`/admin/appointments${buildQuery(filters, page - 1)}`} className={buttonClasses("outline", "sm")}>
              <ChevronLeft className="size-4" aria-hidden="true" /> Previous
            </Link>
          ) : (
            <span />
          )}
          <span className="text-muted">
            Page {page} of {pageCount}
          </span>
          {page < pageCount ? (
            <Link href={`/admin/appointments${buildQuery(filters, page + 1)}`} className={buttonClasses("outline", "sm")}>
              Next <ChevronRight className="size-4" aria-hidden="true" />
            </Link>
          ) : (
            <span />
          )}
        </nav>
      ) : null}
    </>
  );
}
