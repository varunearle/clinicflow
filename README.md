# ClinicFlow

ClinicFlow is a website and appointment-request system for independent dental clinics. Each deployment has two parts:

- **Public clinic website**: home, about, treatments, doctors, gallery, testimonials, contact, WhatsApp, appointment request form, privacy policy and terms.
- **Secure admin dashboard** (`/admin`): staff sign-in, enquiry overview, appointment list with search and filters, detail view, status changes, internal notes, protected deletion, profile and password settings.

All clinic content comes from the database (`clinics`, `services`, `doctors`, `clinic_gallery`, `testimonials`), so a new clinic is a new row plus a deployment with a different `CLINIC_SLUG`. Data isolation between clinics is enforced in PostgreSQL with Row Level Security.

## Stack

Next.js 16 (App Router, TypeScript strict), React 19, Tailwind CSS 4, Lucide icons, Framer Motion, Zod 4, Supabase (Postgres, Auth, Storage), Vercel. Tests: Vitest (unit and integration against a real Supabase) and Playwright (end-to-end).

## Quick start (local)

Requirements: Node 20.9+, Docker.

```bash
npm install
npx supabase start            # local Postgres, Auth and Storage; applies migrations and seed data
cp .env.example .env.local    # fill in the values printed by `supabase start` (see docs/SETUP.md)
npm run admin:provision -- --email you@example.com --clinic demo-dental --role OWNER
npm run dev                   # http://localhost:3000, admin at /admin
```

## Documentation

| Document                                               | Contents                                                                                                   |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| [docs/SETUP.md](docs/SETUP.md)                         | Supabase project, migrations, auth, storage, environment variables, GitHub, Vercel deployment, first admin |
| [docs/SECURITY.md](docs/SECURITY.md)                   | Architecture, RLS policies, threat model, controls, data retention and deletion                            |
| [docs/TESTING.md](docs/TESTING.md)                     | How to run every check, and the latest results                                                             |
| [docs/DEMO-GUIDE.md](docs/DEMO-GUIDE.md)               | A short script for demonstrating ClinicFlow to a clinic                                                    |
| [docs/KNOWN-LIMITATIONS.md](docs/KNOWN-LIMITATIONS.md) | What is not in version one, and open issues                                                                |
| [docs/CUSTOMIZING.md](docs/CUSTOMIZING.md)             | Onboarding a new clinic, branding, per-clinic deployments                                                  |
| [docs/AUDIT.md](docs/AUDIT.md)                         | Audit findings and what was fixed                                                                          |
| [docs/HANDOVER.md](docs/HANDOVER.md)                   | Live URLs, admin access, test results, manual steps                                                        |

## Project layout

```
src/app/(site)/        public website pages
src/app/admin/         login, password reset, dashboard (protected)
src/app/api/appointments/route.ts   public enquiry endpoint
src/app/auth/confirm/  email link verification (password reset, invites)
src/lib/               env validation, Supabase clients, auth helpers, data access, validation schemas
src/proxy.ts           per-request CSP nonce and admin session refresh
supabase/migrations/   schema, RLS policies, storage policies
supabase/seed.sql      clearly labelled demonstration clinic
scripts/               admin provisioning, access removal, bundle secret scan
tests/                 unit, integration (RLS, tenant isolation, API) and e2e
```
