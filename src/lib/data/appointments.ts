import "server-only";
import { z } from "zod";
import type { AdminContext } from "@/lib/auth";
import { APPOINTMENT_STATUSES, type AppointmentStatus } from "@/lib/validation/appointment";
import { isValidIsoDate, todayInTimeZone, addDays } from "@/lib/dates";

export const PAGE_SIZE = 20;

export const listFiltersSchema = z.object({
  q: z.string().max(60).optional().catch(undefined),
  status: z.enum(APPOINTMENT_STATUSES).optional().catch(undefined),
  from: z.string().refine(isValidIsoDate).optional().catch(undefined),
  to: z.string().refine(isValidIsoDate).optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(1000).optional().catch(undefined),
});
export type ListFilters = z.infer<typeof listFiltersSchema>;

/**
 * Lists appointments for the caller's clinic. clinic_id comes from the
 * verified membership (ctx), and RLS enforces it again in the database.
 */
export async function listAppointments(ctx: AdminContext, filters: ListFilters) {
  const page = filters.page ?? 1;
  let query = ctx.supabase
    .from("appointments")
    .select("id, patient_name, phone, preferred_date, preferred_time, status, created_at, services(name)", { count: "exact" })
    .eq("clinic_id", ctx.clinicId)
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

  const q = filters.q?.trim();
  if (q) {
    if (/^[+\d\s-]+$/.test(q)) {
      const digits = q.replace(/\D/g, "");
      if (digits) query = query.ilike("phone", `%${digits}%`);
    } else {
      // Escape LIKE wildcards; the value is sent as a parameter, not concatenated into SQL.
      const safe = q.replace(/[\\%_]/g, (c) => `\\${c}`);
      query = query.ilike("patient_name", `%${safe}%`);
    }
  }
  if (filters.status) query = query.eq("status", filters.status);
  if (filters.from) query = query.gte("preferred_date", filters.from);
  if (filters.to) query = query.lte("preferred_date", filters.to);

  const { data, count, error } = await query;
  if (error) {
    console.error("[appointments] list failed", { code: error.code });
    throw new Error("Unable to load appointments.");
  }
  return { rows: data, total: count ?? 0, page, pageCount: Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE)) };
}

export async function getAppointment(ctx: AdminContext, id: string) {
  if (!z.uuid().safeParse(id).success) return null;
  const { data, error } = await ctx.supabase
    .from("appointments")
    .select("*, services(name)")
    .eq("id", id)
    .eq("clinic_id", ctx.clinicId)
    .maybeSingle();
  if (error) {
    console.error("[appointments] get failed", { code: error.code });
    throw new Error("Unable to load appointment.");
  }
  return data;
}

export async function getDashboardStats(ctx: AdminContext, timeZone: string) {
  const counts: Record<AppointmentStatus, number> = { NEW: 0, CONTACTED: 0, CONFIRMED: 0, COMPLETED: 0, CANCELLED: 0 };
  const { data, error } = await ctx.supabase.rpc("appointment_stats", { p_clinic_id: ctx.clinicId });
  if (error) throw new Error("Unable to load statistics.");
  for (const row of data ?? []) counts[row.status] = Number(row.total);
  const total = Object.values(counts).reduce((a, b) => a + b, 0);

  const today = todayInTimeZone(timeZone);
  const countSince = async (iso: string) => {
    const { count } = await ctx.supabase
      .from("appointments")
      .select("id", { count: "exact", head: true })
      .eq("clinic_id", ctx.clinicId)
      .gte("created_at", iso);
    return count ?? 0;
  };
  const now = Date.now();
  const [last24h, last7d, last30d] = await Promise.all([
    countSince(new Date(now - 864e5).toISOString()),
    countSince(new Date(now - 7 * 864e5).toISOString()),
    countSince(new Date(now - 30 * 864e5).toISOString()),
  ]);
  const { count: upcoming } = await ctx.supabase
    .from("appointments")
    .select("id", { count: "exact", head: true })
    .eq("clinic_id", ctx.clinicId)
    .in("status", ["NEW", "CONTACTED", "CONFIRMED"])
    .gte("preferred_date", today)
    .lte("preferred_date", addDays(today, 7));

  return { counts, total, last24h, last7d, last30d, upcomingWeek: upcoming ?? 0 };
}
