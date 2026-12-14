import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { getEnv } from "@/lib/env";

/**
 * SECURITY: service-role client. Bypasses RLS.
 *
 * Only used for two narrowly scoped server operations:
 *   1. inserting a validated public appointment enquiry (clinic resolved
 *      server-side from CLINIC_SLUG, never from the request body), and
 *   2. the rate-limit counter.
 * Never import this from a Client Component, and never use it to read or
 * change data on behalf of a signed-in user: use createSupabaseServerClient
 * so RLS and membership checks apply.
 */
export function createSupabaseServiceClient() {
  const env = getEnv();
  return createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
