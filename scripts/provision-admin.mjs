#!/usr/bin/env node
/**
 * Securely provisions (or resets) a clinic staff account. Run from a trusted machine only.
 *
 *   node --env-file=.env.local scripts/provision-admin.mjs --email owner@clinic.com --clinic demo-dental --role OWNER
 *
 * Creates a confirmed user with a random temporary password, printed ONCE to
 * this terminal, and adds the clinic membership. Running it again for an
 * existing email resets that user's password and role. The user should change
 * the password from Settings after signing in.
 *
 * Uses the database function provision_staff_user(), the only way accounts
 * can be created (a trigger blocks every other sign-up path).
 *
 * The same thing can be done without this script, in Supabase > SQL Editor:
 *   select public.provision_staff_user('owner@clinic.com', '<a long password>', 'demo-dental', 'OWNER');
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

const tempPassword = randomBytes(18).toString("base64url") + "7a";
const { error } = await supabase.rpc("provision_staff_user", {
  p_email: values.email,
  p_password: tempPassword,
  p_clinic_slug: values.clinic,
  p_role: values.role,
});
if (error) fail(`Provisioning failed: ${error.message}`);

console.log(`Provisioned ${values.email} as ${values.role} of clinic "${values.clinic}".`);
console.log(`Temporary password (shown once, share it securely, change after first sign-in):\n${tempPassword}`);

function fail(message) {
  console.error(`Error: ${message}`);
  process.exit(1);
}
