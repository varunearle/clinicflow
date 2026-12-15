import "server-only";
import { createSupabasePublicClient } from "@/lib/supabase/public";

export type RateLimitBucket = "appointment" | "login" | "reset";

/**
 * Fixed-window rate limit stored in Postgres (works across serverless
 * instances). Limits per bucket are defined in the database function
 * rate_limit_hit(), which salts and hashes the identifier so raw IPs are never
 * stored. Returns true when the request is allowed. Fails closed.
 */
export async function checkRateLimit(bucket: RateLimitBucket, identifier: string): Promise<boolean> {
  const supabase = createSupabasePublicClient();
  const { data, error } = await supabase.rpc("rate_limit_hit", { p_bucket: bucket, p_identifier: identifier.slice(0, 200) });
  if (error) {
    console.error("[rate-limit] check failed", { code: error.code });
    return false;
  }
  return data === true;
}

/** Best-effort client IP from proxy headers set by Vercel. */
export function getClientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim() || "unknown";
  return headers.get("x-real-ip") ?? "unknown";
}
