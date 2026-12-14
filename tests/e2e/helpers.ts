import { randomBytes, randomUUID } from "node:crypto";
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";

config({ path: process.env.TEST_ENV_FILE ?? ".env.local", quiet: true });

export const service = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
export const DEMO_CLINIC_ID = "00000000-0000-4000-8000-000000000001";

export async function createStaffUser(role: "OWNER" | "ADMIN" | "STAFF") {
  const email = `e2e-${role.toLowerCase()}-${randomUUID().slice(0, 8)}@test.clinicflow.invalid`;
  const password = `E2e-${randomBytes(10).toString("hex")}9z`;
  const { data, error } = await service.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  await service.from("clinic_users").insert({ clinic_id: DEMO_CLINIC_ID, user_id: data.user.id, role });
  return { id: data.user.id, email, password, remove: () => service.auth.admin.deleteUser(data.user.id) };
}
