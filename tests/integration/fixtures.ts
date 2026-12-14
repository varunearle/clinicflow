import { randomBytes, randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

export const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
export const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
export const DEMO_CLINIC_ID = "00000000-0000-4000-8000-000000000001";

export type Client = SupabaseClient<Database>;

export const service: Client = createClient<Database>(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
export const anon = (): Client => createClient<Database>(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });

export async function signedIn(email: string, password: string): Promise<Client> {
  const c = anon();
  const { error } = await c.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return c;
}

export function futureDate(days = 5) {
  return new Date(Date.now() + days * 864e5).toISOString().slice(0, 10);
}

type Role = "OWNER" | "ADMIN" | "STAFF";

/**
 * Creates two isolated clinics (A and B), staff users with different roles,
 * services and one appointment in each clinic. Everything is removed by cleanup().
 */
export async function createFixtures() {
  const tag = randomBytes(4).toString("hex");
  const created: { users: string[]; clinics: string[] } = { users: [], clinics: [] };

  async function clinic(name: string) {
    const { data, error } = await service
      .from("clinics")
      .insert({ name: `Test Clinic ${name}`, slug: `test-${name.toLowerCase()}-${tag}` })
      .select()
      .single();
    if (error) throw error;
    created.clinics.push(data.id);
    const { data: svc, error: e2 } = await service
      .from("services")
      .insert({ clinic_id: data.id, name: "Check-up", slug: "check-up" })
      .select()
      .single();
    if (e2) throw e2;
    const { data: appt, error: e3 } = await service
      .from("appointments")
      .insert({
        clinic_id: data.id,
        patient_name: `Patient ${name}`,
        phone: "+919800000000",
        service_id: svc.id,
        preferred_date: futureDate(),
        preferred_time: "MORNING",
        consent_at: new Date().toISOString(),
        admin_notes: `secret note for ${name}`,
      })
      .select()
      .single();
    if (e3) throw e3;
    return { id: data.id, serviceId: svc.id, appointmentId: appt.id };
  }

  async function user(clinicId: string, role: Role) {
    const email = `${role.toLowerCase()}-${randomUUID().slice(0, 8)}@test.clinicflow.invalid`;
    const password = `Pw-${randomBytes(12).toString("hex")}1a`;
    const { data, error } = await service.auth.admin.createUser({ email, password, email_confirm: true });
    if (error) throw error;
    created.users.push(data.user.id);
    const { error: e2 } = await service.from("clinic_users").insert({ clinic_id: clinicId, user_id: data.user.id, role });
    if (e2) throw e2;
    return { id: data.user.id, email, password, client: await signedIn(email, password) };
  }

  const A = await clinic("A");
  const B = await clinic("B");
  const aOwner = await user(A.id, "OWNER");
  const aStaff = await user(A.id, "STAFF");
  const bAdmin = await user(B.id, "ADMIN");

  // An authenticated user with no clinic membership at all
  const outsiderEmail = `outsider-${randomUUID().slice(0, 8)}@test.clinicflow.invalid`;
  const outsiderPassword = `Pw-${randomBytes(12).toString("hex")}1a`;
  const { data: od } = await service.auth.admin.createUser({ email: outsiderEmail, password: outsiderPassword, email_confirm: true });
  created.users.push(od.user!.id);
  const outsider = await signedIn(outsiderEmail, outsiderPassword);

  async function cleanup() {
    for (const id of created.clinics) {
      const { data: objs } = await service.storage.from("clinic-media").list(id);
      if (objs?.length) await service.storage.from("clinic-media").remove(objs.map((o) => `${id}/${o.name}`));
      const { data: priv } = await service.storage.from("clinic-private").list(id);
      if (priv?.length) await service.storage.from("clinic-private").remove(priv.map((o) => `${id}/${o.name}`));
      await service.from("clinics").delete().eq("id", id);
    }
    for (const id of created.users) await service.auth.admin.deleteUser(id);
  }

  return { A, B, aOwner, aStaff, bAdmin, outsider, cleanup };
}
