#!/usr/bin/env node
/**
 * Revokes a user's access to a clinic (and optionally deletes the auth user).
 *   node --env-file=.env.local scripts/remove-admin.mjs --email staff@clinic.com --clinic demo-dental [--delete-user]
 */
import { parseArgs } from "node:util";
import { createClient } from "@supabase/supabase-js";

const { values } = parseArgs({
  options: { email: { type: "string" }, clinic: { type: "string" }, "delete-user": { type: "boolean", default: false } },
});
if (!values.email || !values.clinic) {
  console.error("Usage: --email <email> --clinic <slug> [--delete-user]");
  process.exit(1);
}
const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});
const { data: clinic } = await supabase.from("clinics").select("id").eq("slug", values.clinic).single();
let page = 1,
  user;
while (!user) {
  const { data } = await supabase.auth.admin.listUsers({ page, perPage: 200 });
  if (!data.users.length) break;
  user = data.users.find((u) => u.email?.toLowerCase() === values.email.toLowerCase());
  page++;
}
if (!clinic || !user) {
  console.error("Clinic or user not found");
  process.exit(1);
}
await supabase.from("clinic_users").delete().eq("clinic_id", clinic.id).eq("user_id", user.id);
if (values["delete-user"]) await supabase.auth.admin.deleteUser(user.id);
console.log("Access revoked.");
