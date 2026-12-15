import "server-only";
import { z } from "zod";
import { siteUrl, supabaseAnonKey, supabaseUrl } from "@/lib/config";

/**
 * Server-side configuration. Everything here is public or has a safe default,
 * so the app runs without any secrets: privileged database work happens in
 * narrowly scoped SECURITY DEFINER functions (see migration 4).
 */
const serverEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(20),
  CLINIC_SLUG: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  NEXT_PUBLIC_SITE_URL: z.url(),
  ALLOW_INTERNATIONAL_PHONES: z
    .enum(["true", "false"])
    .default("true")
    .transform((v) => v === "true"),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cached: ServerEnv | null = null;

export function getEnv(): ServerEnv {
  if (cached) return cached;
  const parsed = serverEnvSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: supabaseUrl(),
    NEXT_PUBLIC_SUPABASE_ANON_KEY: supabaseAnonKey(),
    CLINIC_SLUG: process.env.CLINIC_SLUG || "demo-dental",
    NEXT_PUBLIC_SITE_URL: siteUrl(),
    ALLOW_INTERNATIONAL_PHONES: process.env.ALLOW_INTERNATIONAL_PHONES || undefined,
  });
  if (!parsed.success) {
    const invalid = parsed.error.issues.map((i) => i.path.join(".")).join(", ");
    throw new Error(`Invalid environment variables: ${invalid}`);
  }
  cached = parsed.data;
  return cached;
}
