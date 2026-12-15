# Setup and deployment

Everything below uses free tiers (Supabase Free, Vercel Hobby). No paid service or domain is required.

## 1. Create the Supabase project

1. Sign in at https://supabase.com and create a new project (Free plan). Choose a region close to the clinic (for India: `ap-south-1` Mumbai).
2. Save the database password in a password manager. You only need it for the CLI.
3. In **Project Settings > API** (or the **Connect** button) note the **Project URL**, the **anon / publishable key** and the **service_role / secret key**.

## 2. Apply the database migrations

Migrations live in `supabase/migrations/` and must be applied in order:

| File                                          | Purpose                                                                                        |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `20261214000001_core_schema.sql`              | Tables, constraints, indexes, timestamps                                                       |
| `20261214000002_rls_policies.sql`             | Row Level Security, grants, helper functions, rate-limit function, stats function              |
| `20261214000003_storage.sql`                  | Storage buckets with size and MIME limits, storage policies                                    |
| `20261214000004_public_rpc_and_hardening.sql` | Public enquiry and rate-limit functions, sign-up lockdown trigger, staff provisioning function |
| `20261215000005_clinic_branding.sql`          | Per-clinic brand colour                                                                        |

Option A, Supabase CLI (recommended):

```bash
npx supabase login
npx supabase link --project-ref <your-project-ref>
npx supabase db push          # applies all migrations
```

Option B, dashboard: open **SQL Editor**, paste each migration file in order and run it.

Seed the demonstration clinic (optional, for demos): run `supabase/seed.sql` in the SQL Editor. It contains only clearly labelled sample content and no patient data.

**Rollback and recovery.** Migrations are forward-only. To undo in development use `npx supabase db reset` (destroys local data). In production, take a backup first (Free plan: daily backups; you can also run `npx supabase db dump -f backup.sql`), and write a new corrective migration rather than editing an applied one. To remove ClinicFlow entirely, drop the tables in reverse dependency order (`appointments`, `testimonials`, `clinic_gallery`, `services`, `doctors`, `clinic_users`, `clinics`, `rate_limits`) and the two enum types.

## 3. Configure authentication

In **Authentication > Sign In / Providers**:

- Keep **Email** enabled.
- Turn **Allow new users to sign up** OFF (recommended). Even if left on, a database trigger from migration 4 rejects every account not created by `provision_staff_user()`, so nobody can register themselves.
- Turn **Confirm email** on (recommended).
- Set the minimum password length to 10 (Authentication > Policies / Passwords).

In **Authentication > URL Configuration**:

- **Site URL**: your production URL, e.g. `https://clinicflow-demo.vercel.app`
- **Redirect URLs**: `https://<your-domain>/**` (and `http://localhost:3000/**` for development)

In **Authentication > Email Templates**, replace the **Reset password** and **Invite user** templates with the contents of `supabase/templates/recovery.html` and `supabase/templates/invite.html`. These send links to `/auth/confirm` with a one-time token hash, which the server verifies; tokens are never placed in the URL fragment or exposed to scripts.

Email delivery: Supabase's built-in email sender is rate limited (a few emails per hour) and meant for testing. For production, add a custom SMTP provider in **Authentication > Emails > SMTP Settings**. Many providers have free tiers.

## 4. Configure storage

The storage migration creates two buckets:

- `clinic-media` (public read): logos, doctor photos, gallery. Max 5 MB; JPEG, PNG, WebP, AVIF only.
- `clinic-private` (members only): private administrative files. Max 10 MB; images and PDF.

Objects must be stored at `<clinic_id>/<filename>`. Only OWNER and ADMIN users of that clinic can upload. Check **Storage > Policies** shows the policies from the migration. If you upload images to `clinic-media`, use the public URL in the `image_url` columns.

## 5. Environment variables

| Variable                        | Secret?                                 | Where to get it                                                    |
| ------------------------------- | --------------------------------------- | ------------------------------------------------------------------ |
| `NEXT_PUBLIC_SUPABASE_URL`      | No                                      | Supabase > Project Settings > API > Project URL                    |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | No (public by design, protected by RLS) | Supabase > Project Settings > API > anon / publishable key         |
| `CLINIC_SLUG`                   | No                                      | The `slug` of the clinic this deployment shows, e.g. `demo-dental` |
| `NEXT_PUBLIC_SITE_URL`          | No                                      | Your public URL, e.g. `https://clinicflow-demo.vercel.app`         |
| `ALLOW_INTERNATIONAL_PHONES`    | No                                      | `true` to accept `+country` numbers in addition to Indian mobiles  |

All of these are **optional on Vercel**: without them the app uses the ClinicFlow production Supabase project (public URL and anon key in `src/lib/config.ts`), `demo-dental`, and the Vercel production domain. Set them only to point a deployment at a different project or clinic.

`SUPABASE_SERVICE_ROLE_KEY` is **not** used by the website. Put it only in `.env.local` on a trusted machine to run the provisioning scripts or the test suite. Never add it to Vercel.

Locally these go in `.env.local` (git-ignored). Never commit real values.

## 6. Connect GitHub

Push the repository to a private GitHub repository. `.env*` files are ignored (except `.env.example`). Before pushing, confirm no secrets are tracked: `git ls-files | grep -i env` should show only `.env.example`.

## 7. Deploy to Vercel

1. In Vercel, **Add New > Project**, import the GitHub repository. Framework preset: Next.js. No build settings need changing.
2. No environment variables are required (see step 5). Add them only to use a different Supabase project, clinic or domain.
3. Deploy. Every push to `main` redeploys automatically.
4. Update Supabase **Site URL** and **Redirect URLs** (step 3) to the production URL.

## 8. Test the production deployment

1. Open the site; check home, treatments, book, privacy, terms load.
2. Submit a test appointment request using test details (not a real patient).
3. Sign in at `/admin`, find the request, change its status, add a note, reload to confirm both persisted.
4. Log out and confirm `/admin` redirects to the login page.
5. Check headers: `curl -sI https://<your-domain> | grep -i -E "content-security|strict-transport|x-content-type"`.
6. Delete the test request (OWNER/ADMIN) once done.

To run the automated end-to-end suite against production (it creates and removes its own test users and records):

```bash
TEST_BASE_URL=https://<your-domain> TEST_ENV_FILE=.env.production.local npm run test:e2e
```

## 9. Provision the first administrator (securely)

Easiest (no keys needed): in Supabase, open **SQL Editor** and run, with your own email and a long password:

```sql
select public.provision_staff_user('owner@clinic.com', '<a long random password>', 'demo-dental', 'OWNER');
```

Running it again for the same email resets that user's password and role. Clear the editor afterwards so the password is not left in the saved query.

Alternatively, run the script from your own machine, never from a browser, with the production values in a local, git-ignored env file:

```bash
node --env-file=.env.production.local scripts/provision-admin.mjs --email owner@clinic.com --clinic demo-dental --role OWNER
```

The script creates the account with a random temporary password and prints it **once**. Share it with the owner through a secure channel; they should change it immediately in **Account settings**.

Roles:

| Role  | Can do                                                                           |
| ----- | -------------------------------------------------------------------------------- |
| STAFF | View appointments and notes, change status, edit notes                           |
| ADMIN | Everything STAFF can, plus delete appointments and edit clinic content and media |
| OWNER | Everything ADMIN can, plus see the clinic's team list                            |

Revoke access: `node --env-file=... scripts/remove-admin.mjs --email staff@clinic.com --clinic demo-dental [--delete-user]`.

## Adding another clinic

1. Insert a row in `clinics` with a new `slug`, plus its `services`, `doctors`, `clinic_gallery` rows (SQL Editor or Supabase Table Editor).
2. Create a new Vercel project from the same repository with `CLINIC_SLUG` set to the new slug and its own `NEXT_PUBLIC_SITE_URL`.
3. Provision that clinic's owner with `--clinic <new-slug>`.

Both clinics can share one Supabase project; RLS keeps their appointments, notes, users and files separate.

## Replacing the demo content

Edit the `clinics` row for `demo-dental` (name, tagline, contact details, `whatsapp_number` in international format without `+`, e.g. `919812345678`, `maps_url`, `maps_embed_url`, `opening_hours`) and set `is_demo = false`. Replace sample doctor profiles with verified details, or set `is_active = false`. Testimonials are only shown when `is_approved = true`, which requires `permission_confirmed = true`.
