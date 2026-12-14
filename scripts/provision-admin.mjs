#!/usr/bin/env node
/**
 * Securely provisions a clinic staff account. Run from a trusted machine only.
 *
 *   node --env-file=.env.local scripts/provision-admin.mjs --email owner@clinic.com --clinic demo-dental --role OWNER
 *   node --env-file=.env.local scripts/provision-admin.mjs --email staff@clinic.com --clinic demo-dental --role STAFF --invite
 *
 * Default: creates the user with a random temporary password, printed ONCE to
 * this terminal. The user should change it from Profile settings after the
 * first sign-in. With --invite, Supabase emails an invitation link instead
 * (requires SMTP configured in Supabase).
 *
 * Requires SUPABASE_SERVICE_ROLE_KEY: never run this in a browser or commit keys.
 */
import { randomBytes } from "node:crypto";
import { parseArgs } from "node:util";
import { createClient } from "@supabase/supabase-js";

const { values } = parseArgs({
  options: {
    email: { type: "string" },
    clinic: { type: "string" },
    role: { type: "string", default: "STAFF" },
    invite: { type: "boolean", default: false },
  },
});

const ROLES = ["OWNER", "ADMIN", "STAFF"];
if (!values.email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(values.email)) fail("Pass a valid --email");
if (!values.clinic) fail("Pass --clinic <clinic slug>");
if (!ROLES.includes(values.role)) fail(`--role must be one of ${ROLES.join(", ")}`);

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) fail("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set");

const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

const { data: clinic, error: clinicError } = await supabase.from("clinics").select("id, name").eq("slug", values.clinic).maybeSingle();
if (clinicError || !clinic) fail(`Clinic "${values.clinic}" not found`);

let userId;
let tempPassword;
if (values.invite) {
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const { data, error } = await supabase.auth.admin.inviteUserByEmail(values.email, {
    redirectTo: `${site}/auth/confirm?next=/admin/reset-password`,
  });
  if (error) fail(`Invite failed: ${error.message}`);
  userId = data.user.id;
} else {
  tempPassword = randomBytes(18).toString("base64url") + "7a";
  const { data, error } = await supabase.auth.admin.createUser({ email: values.email, password: tempPassword, email_confirm: true });
  if (error) fail(`Create user failed: ${error.message}`);
  userId = data.user.id;
}

const { error: memberError } = await supabase
  .from("clinic_users")
  .upsert({ clinic_id: clinic.id, user_id: userId, role: values.role }, { onConflict: "clinic_id,user_id" });
if (memberError) fail(`Could not add clinic membership: ${memberError.message}`);

console.log(`Provisioned ${values.email} as ${values.role} of "${clinic.name}".`);
if (tempPassword) {
  console.log(`Temporary password (shown once, share it securely, change after first sign-in):\n${tempPassword}`);
} else {
  console.log("An invitation email has been sent.");
}

function fail(message) {
  console.error(`Error: ${message}`);
  process.exit(1);
}
