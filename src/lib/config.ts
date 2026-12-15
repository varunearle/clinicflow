/**
 * Public, non-secret configuration with safe defaults.
 *
 * The Supabase URL and anon (publishable) key are designed to be public: they
 * are sent to every browser and all access is governed by Row Level Security.
 * Defaults point at the ClinicFlow production project so a fresh Vercel deploy
 * works without any environment variables. Set the env vars to use another
 * project (local development and tests always set them).
 *
 * Never put secrets (service-role key, passwords) in this file.
 */
export const DEFAULT_SUPABASE_URL = "https://jrpkwfrrkqtmpjvuprdo.supabase.co";
export const DEFAULT_SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpycGt3ZnJya3F0bXBqdnVwcmRvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcyODgxMzgsImV4cCI6MjExMjg2NDEzOH0.V8CVQbeFZ7Rm8FE73LGNYRl8DK8nUK6zqLysr_djxhE";

export function supabaseUrl(): string {
  return process.env.NEXT_PUBLIC_SUPABASE_URL || DEFAULT_SUPABASE_URL;
}

export function supabaseAnonKey(): string {
  return process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || DEFAULT_SUPABASE_ANON_KEY;
}

/**
 * Canonical site URL: explicit NEXT_PUBLIC_SITE_URL, else the Vercel production
 * domain (set automatically by Vercel), else localhost for development.
 */
export function siteUrl(): string {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return "http://localhost:3000";
}
