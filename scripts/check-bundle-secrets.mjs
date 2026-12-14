#!/usr/bin/env node
/**
 * Fails if server-only secrets appear in the browser bundle (.next/static).
 * Run after `npm run build`, with the same environment used for the build.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const secrets = {
  SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
  RATE_LIMIT_SALT: process.env.RATE_LIMIT_SALT,
};
const forbiddenStrings = ["SUPABASE_SERVICE_ROLE_KEY", "RATE_LIMIT_SALT", "service_role", "sb_secret_"];

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* walk(p);
    else yield p;
  }
}

let files = 0;
const problems = [];
for (const file of walk(".next/static")) {
  if (!/\.(js|css|html|json|map)$/.test(file)) continue;
  files++;
  const content = readFileSync(file, "utf8");
  for (const [name, value] of Object.entries(secrets)) {
    if (value && value.length >= 8 && content.includes(value)) problems.push(`${file}: contains the value of ${name}`);
  }
  for (const s of forbiddenStrings) if (content.includes(s)) problems.push(`${file}: contains "${s}"`);
}
if (files === 0) {
  console.error("No files found in .next/static. Run `npm run build` first.");
  process.exit(1);
}
if (problems.length) {
  console.error(`Secret leak check FAILED:\n${problems.join("\n")}`);
  process.exit(1);
}
console.log(`Secret leak check passed: scanned ${files} browser bundle files, no server secrets found.`);
