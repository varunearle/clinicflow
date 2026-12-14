import "server-only";
import { createHash } from "node:crypto";
import { createSupabaseServiceClient } from "@/lib/supabase/admin";
import { getEnv } from "@/lib/env";

/**
 * Hashes an identifier (e.g. client IP) with a server-side salt so raw IPs are
 * never stored. Uses Node's crypto (no custom cryptography).
 */
export function hashIdentifier(value: string): string {
  return createHash("sha256").update(`${getEnv().RATE_LIMIT_SALT}:${value}`).digest("hex");
}

/**
 * Fixed-window rate limit stored in Postgres, so it works across serverless
 * instances. Returns true when the request is allowed.
 * Fails closed: if the limiter itself errors, the request is rejected.
 */
export async function checkRateLimit(bucket: string, identifier: string, limit: number, windowSeconds: number) {
  const supabase = createSupabaseServiceClient();
  const { data, error } = await supabase.rpc("check_rate_limit", {
    p_key: `${bucket}:${hashIdentifier(identifier)}`,
    p_limit: limit,
    p_window_seconds: windowSeconds,
  });
  if (error) {
    console.error("[rate-limit] check failed", { code: error.code });
    return false;
  }
  return data === true;
}

/** Best-effort client IP from proxy headers set by Vercel. */
export function getClientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return headers.get("x-real-ip") ?? "unknown";
}
