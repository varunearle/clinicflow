# ClinicFlow audit (15 December 2026)

Scope: whole repository (Next.js app, Supabase migrations, RLS, storage, auth, tests, deployment) and the live deployment at https://clinicflow-3uok.vercel.app. Before changes, the working state was preserved on branch `recovery/pre-hardening-2026-12-15` and the database schema was exported to `docs/backups/schema-2026-12-15-pre-hardening.sql`. All suites were re-run first (unit 43/43, integration 42/42, end-to-end 21/21, build, lint, typecheck, `npm audit` 0) rather than trusting earlier results.

Status key: **Fixed** (with regression test where testable), **Manual** (needs an account setting only the owner can change), **Accepted** (documented limitation).

## Critical

| #   | Finding                                                                       | Root cause                                                                                                                                         | Status                                                                                                                                                                          |
| --- | ----------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C1  | Live site showed "Something went wrong" on every page after the first deploy. | The app required secret environment variables (service-role key, salt) that were not set in Vercel, and the deployment tooling could not set them. | **Fixed**: the app now needs no secrets. Public Supabase URL/anon key are defaults; privileged work moved into narrowly scoped database functions (migration 4). Verified live. |

## High

| #   | Finding                                                                                                    | Root cause                                                                                                        | Status                                                                                                                                                               |
| --- | ---------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| H1  | Pages took 1 to 3 s to start rendering (measured TTFB).                                                    | Vercel functions ran in Washington DC (`iad1`) while the database is in Mumbai, so every query crossed the world. | **Fixed**: `vercel.json` pins functions to Mumbai (`bom1`).                                                                                                          |
| H2  | Each admin page made 3 to 4 round trips to Supabase Auth.                                                  | Proxy called `getUser()`, and layout and page each re-ran the membership lookup.                                  | **Fixed**: proxy uses `getClaims()` (signature-verified JWT); `getAdminContext()` is cached per request. Pages still verify with `getUser()` + membership.           |
| H3  | Clinic owners could not change their phone, WhatsApp, address or hours; everything needed database access. | Feature missing.                                                                                                  | **Fixed**: Admin > Clinic settings (OWNER/ADMIN edit, STAFF read-only), validated with Zod, enforced by RLS and column grants. 3 e2e + 2 integration + 7 unit tests. |
| H4  | Password-reset emails would link to the wrong site.                                                        | Supabase Auth "Site URL" is still the default; this setting cannot be changed through the available tooling.      | **Manual** (1 setting, see HANDOVER step 2).                                                                                                                         |
| H5  | Admin self-registration depended only on a dashboard toggle.                                               | Supabase sign-up was on by default in the hosted project.                                                         | **Fixed**: trigger on `auth.users` rejects every account not created by `provision_staff_user()`; tested.                                                            |

## Medium

| #   | Finding                                                                                                                                                                           | Status                                                                                                                                                                     |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M1  | Accessibility: header logo link's accessible name did not match its visible text (WCAG 2.5.3) on every public page; demo badge contrast too low. Found by the new axe-core tests. | **Fixed**; 7 public and 4 admin pages now pass automated WCAG 2.1 A/AA checks.                                                                                             |
| M2  | Demo clinic had no call or WhatsApp buttons, so the demo looked unfinished.                                                                                                       | **Fixed**: clearly labelled Demo buttons explain what the real button does; no invented numbers. Tested.                                                                   |
| M3  | Brand colour could not be changed per clinic.                                                                                                                                     | **Fixed**: `clinics.brand_color` (migration 5) with an enforced 4.5:1 contrast minimum.                                                                                    |
| M4  | Alerts, empty states and loading placeholders were hand-written per page.                                                                                                         | **Fixed**: reusable `Alert`, `EmptyState`, `Skeleton`, `Modal` components.                                                                                                 |
| M5  | Supabase PKCE email links (`?code=`) were not handled by `/auth/confirm`.                                                                                                         | **Fixed**.                                                                                                                                                                 |
| M6  | Rate limiting depended on a secret salt in Vercel.                                                                                                                                | **Fixed**: salt lives in the non-exposed `private` schema; added per-phone (3/hour) and per-clinic (50/10 min) limits that cannot be bypassed by calling the API directly. |

## Security review summary

No SQL built from strings; all writes validated with strict Zod schemas and re-checked by RLS and column grants; no service-role key anywhere in the running app; browser bundle and full git history scanned (only the public anon key found); CSP with per-request nonce, HSTS, frame denial; same-origin and content-type checks on the public API; generic errors; no patient data in logs or URLs. Full matrix in [SECURITY.md](SECURITY.md).

## Database review

Tables, foreign keys (including the composite clinic/service key), check constraints and indexes were reviewed against the schema export. No integrity defects were found. Changes are additive only: migration 4 (functions, trigger, private schema) and migration 5 (`brand_color`). No tables dropped, no data deleted, no project reset.

## Accepted limitations

- All pages render per request (needed for the nonce-based CSP), so the CDN does not cache HTML.
- One clinic per deployment; one clinic per staff account in the dashboard.
- Doctors, treatments, photos and testimonials are edited in the Supabase Table Editor (no dashboard screens yet).
- No MFA, audit log or new-enquiry notifications yet.
- The per-clinic limit could be used by someone calling the API directly to pause new enquiries for up to 10 minutes.
- `style-src 'unsafe-inline'` (inline style attributes only; scripts remain nonce-only).
