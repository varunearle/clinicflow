# ClinicFlow handover (15 December 2026, updated after the production-readiness pass)

See also [AUDIT.md](AUDIT.md) (findings and fixes) and [CUSTOMIZING.md](CUSTOMIZING.md) (new clinics).

## A. Live URL

https://clinicflow-3uok.vercel.app (Vercel Hobby, auto-deploys on every push to `main`).
Admin: https://clinicflow-3uok.vercel.app/admin

## B. GitHub

https://github.com/varunearle/clinicflow (private, branch `main`).

## C. Admin login

- One OWNER account exists for the demo clinic (`demo-dental`), created with `provision_staff_user()`.
- The temporary password was given to the owner privately. Change it after first sign-in: Admin > Settings > Change password.
- Add or reset staff: in Supabase SQL Editor run
  `select public.provision_staff_user('<email>', '<long password>', 'demo-dental', 'STAFF');` (roles: OWNER, ADMIN, STAFF).
- Public sign-up is impossible: a trigger on `auth.users` rejects any account not created by that function.

## D. Supabase

- Project `clinicflow` (ref `jrpkwfrrkqtmpjvuprdo`), region ap-south-1 (Mumbai), Free plan.
- Migrations 1 to 5 and the demo seed are applied. RLS is enabled and forced on every table.
- The website uses only the public anon key (default in `src/lib/config.ts`). No secrets are stored in Vercel or in the code.

## E. Security results

Local (real Supabase stack, production build): 42/42 integration tests including RLS tenant isolation (clinic A vs clinic B), role checks, mass assignment, sign-up lockdown, RPC permissions, rate limits; bundle secret scan pass; `npm audit` 0 vulnerabilities.

Live (15 Dec 2026, run against the production URL):

| Check                                                                                                                             | Result                                    |
| --------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| CSP (nonce, strict-dynamic, frame-ancestors none), HSTS, nosniff, X-Frame-Options DENY, Referrer-Policy, Permissions-Policy, COOP | Present                                   |
| `X-Powered-By`                                                                                                                    | Absent                                    |
| API: cross-origin request / missing Origin                                                                                        | 403                                       |
| API: wrong content type                                                                                                           | 415                                       |
| API: extra fields (`status`, `clinic_id`)                                                                                         | 400, rejected                             |
| API: GET                                                                                                                          | 405                                       |
| `/admin/*` without a session                                                                                                      | 307 to `/admin/login`                     |
| Wrong credentials                                                                                                                 | Generic "Email or password is incorrect." |
| Migration 4 functions and sign-up trigger in production DB                                                                        | Verified present                          |

## F. Functional results

Local: unit 52/52, integration 44/44, end-to-end 32/32 (Playwright, Chrome, including axe-core accessibility on 11 pages), typecheck, lint and build pass. Lighthouse live: mobile 94 / desktop 100 performance, 100 accessibility, 100 best practices.

Live (Playwright against production): all public pages return 200 and unknown pages 404; images load; a booking submitted through the form shows the confirmation and appears in the admin list (found by phone search); status and notes saved and persisted after reload; record deleted with typed confirmation; logout ends the session; no horizontal overflow at 360, 390, 768, 1024 and 1440 px; no browser console errors. The live test record was deleted.

## G. Remaining issues

1. Demo clinic has no phone, WhatsApp, email or street address (none were invented). WhatsApp and call buttons appear once these are added.
2. Supabase Auth "Site URL" is still the default, so password-reset emails would link to the wrong address, and the built-in email sender is limited to a few emails per hour.
3. Sample content: placeholder doctor profiles, Unsplash photos, no testimonials. Privacy and Terms pages are drafts needing legal review.
4. Free tiers: Supabase pauses a project after about a week with no activity (one click to resume); `*.vercel.app` domain, no custom domain bought.
5. The per-clinic limit (50 enquiries per 10 minutes) protects the database but someone calling the API directly could use it to block new enquiries for up to 10 minutes.
   5b. Clinic settings (contact, hours, brand colour) are now in the dashboard; doctors, treatments and photos are still edited in Supabase.
6. See [KNOWN-LIMITATIONS.md](KNOWN-LIMITATIONS.md): no content-editing screens (edit in Supabase Table Editor), no MFA, no audit log, no notifications.

## H. Manual steps (all optional for the demo)

1. Change the admin password: sign in, Settings, Change password.
2. Make password-reset emails work: Supabase > Authentication > URL Configuration > Site URL = `https://clinicflow-3uok.vercel.app`, and add `https://clinicflow-3uok.vercel.app/**` to Redirect URLs.
3. Add real clinic details in Admin > Clinic settings. Replace doctors and photos in Supabase Table Editor; for a real clinic follow CUSTOMIZING.md.
4. For real patients: add custom SMTP in Supabase, enable MFA for staff, and have a lawyer review the Privacy and Terms pages.
