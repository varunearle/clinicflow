# Security

ClinicFlow is built as an internet-facing product that handles patient contact details. No application can be guaranteed unbreakable; this document describes the safeguards in place, how they were tested, and what remains.

## Architecture and trust boundaries

```
Browser ──► Vercel (Next.js)
              ├─ public pages        ─► Supabase (anon key, RLS: public rows only)
              ├─ POST /api/appointments ─► validation, spam checks ─► Supabase (anon key, submit_appointment() function)
              └─ /admin pages + server actions ─► Supabase (user's session, RLS: own clinic only)
```

- The browser never talks to Supabase directly. All database access happens on the server.
- **The running app holds no secrets.** The Supabase service-role key is not used by the website at all (only by the provisioning scripts and the test suite on a trusted machine). Privileged steps happen inside narrowly scoped `SECURITY DEFINER` database functions (migration 4) that validate their own input and can do only one thing:
  - `submit_appointment()`: re-validates the enquiry, resolves the clinic from its slug (from server configuration, never the request body), forces status `NEW`, checks the treatment belongs to the clinic, rejects duplicates, and applies per-IP (5 / 10 min), per-phone (3 / hour) and per-clinic (50 / 10 min) limits. The last two cannot be bypassed by calling the Supabase API directly.
  - `rate_limit_hit()`: fixed buckets and limits defined in SQL; identifiers are hashed with a salt kept in the non-exposed `private` schema.
  - `provision_staff_user()`: creates staff accounts; executable by the service role / SQL editor only.
- A trigger on `auth.users` rejects **every** account creation (public sign-up, invites, Admin API) that does not come from `provision_staff_user()`, so admin self-registration is impossible even if sign-up is left enabled in the Supabase dashboard.
- All admin reads and writes use the signed-in user's session, so **Row Level Security applies to every admin operation** in addition to the application checks.

## Database security (RLS)

RLS is enabled **and forced** on every table. Default privileges for `anon` and `authenticated` are revoked, then granted back table by table and column by column.

| Table                 | anon               | authenticated member of the clinic                                                              | Notes                                                                                                                            |
| --------------------- | ------------------ | ----------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `clinics`             | read               | read; OWNER/ADMIN update allowed columns                                                        |                                                                                                                                  |
| `services`, `doctors` | read active rows   | read all of own clinic; OWNER/ADMIN write                                                       |                                                                                                                                  |
| `testimonials`        | read approved rows | OWNER/ADMIN write                                                                               | approval requires `permission_confirmed` (CHECK constraint)                                                                      |
| `clinic_gallery`      | read               | OWNER/ADMIN write                                                                               |                                                                                                                                  |
| `appointments`        | **no access**      | read; update **only** `status` and `admin_notes`; delete OWNER/ADMIN                            | column-level grants block mass assignment and moving rows between clinics                                                        |
| `clinic_users`        | no access          | read own row; OWNER reads clinic team; **no writes for anyone except `provision_staff_user()`** | prevents self-registration and role escalation                                                                                   |
| `rate_limits`         | no access          | no access                                                                                       | used only via `rate_limit_hit()` / `submit_appointment()` (fixed limits, hashed keys); `check_rate_limit()` is service role only |

Membership checks use `is_clinic_member()` and `has_clinic_role()`: `SECURITY DEFINER` functions with a fixed empty `search_path` that only answer questions about the caller (`auth.uid()`). A composite foreign key `(clinic_id, service_id)` makes it impossible to attach another clinic's service to an appointment.

Storage: objects must be at `<clinic_id>/<file>`; `storage_clinic_id()` rejects anything else (nested paths, `..`, non-UUID folders). Only OWNER/ADMIN of that clinic can write; the private bucket is readable by that clinic's members only. Bucket-level limits enforce size (5 MB / 10 MB) and MIME allowlists (no SVG or HTML).

## Application controls

| Risk                         | Control                                                                                                                                                                                                                                                                                                        |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Broken access control / IDOR | Every admin page and server action calls `getAdminContext()` (verifies the session with Supabase Auth via `getUser()`, loads membership from the DB) and scopes queries to the membership's `clinic_id`; RLS enforces the same rules again. IDs from URLs are validated as UUIDs and still filtered by clinic. |
| Role escalation              | Roles live only in `clinic_users`, which has no write grant for users. Role checks use the DB role, never client state.                                                                                                                                                                                        |
| Public registration          | Sign-up disabled in Supabase config **and** blocked by a database trigger on `auth.users`; login also signs out any authenticated user without a clinic membership.                                                                                                                                            |
| SQL injection                | Supabase/PostgREST parameterised queries only; search terms escape LIKE wildcards; no SQL is built from strings.                                                                                                                                                                                               |
| XSS                          | React escapes all output; patient text is rendered as text; no `dangerouslySetInnerHTML` except JSON-LD built server-side from DB values with `<` escaped. Strict nonce-based CSP with `strict-dynamic`, no `unsafe-inline` scripts.                                                                           |
| CSRF                         | Server actions use Next.js built-in origin checks; the public endpoint requires a same-origin `Origin` header and `application/json`; auth cookies are `SameSite=Lax`.                                                                                                                                         |
| Mass assignment              | Zod `strictObject` rejects unknown fields; DB column grants restrict updatable columns.                                                                                                                                                                                                                        |
| Open redirects               | `/auth/confirm` redirects only to an allowlist (`/admin`, `/admin/reset-password`).                                                                                                                                                                                                                            |
| SSRF / path traversal        | The server never fetches user-supplied URLs; `next/image` only allows `images.unsplash.com` and the Supabase public storage path; storage paths are validated in the DB.                                                                                                                                       |
| Malicious uploads            | Bucket MIME allowlist and size limits; SVG/HTML rejected; writes restricted by role and clinic folder.                                                                                                                                                                                                         |
| Brute force                  | Supabase Auth rate limits plus an app-level limit of 20 sign-in attempts per IP per 15 minutes; password reset limited to 5 per IP per hour.                                                                                                                                                                   |
| Spam / abuse                 | Rate limit (5 enquiries per IP per 10 minutes, stored in Postgres so it works across serverless instances, fails closed), honeypot field, minimum fill time, duplicate detection (same phone, date and treatment within 15 minutes is not stored twice), 8 KB body limit.                                      |
| Account enumeration          | Login and password reset return the same message whether or not the account exists.                                                                                                                                                                                                                            |
| Information leakage          | Generic user-facing errors; logs contain error codes only (no patient data, passwords or tokens); `X-Powered-By` removed; admin pages `no-store` and `noindex`.                                                                                                                                                |
| Secrets                      | Only `NEXT_PUBLIC_*` values reach the browser. `scripts/check-bundle-secrets.mjs` scans the built browser bundle for the service key and related strings. `.env*` is git-ignored.                                                                                                                              |

HTTP headers: `Content-Security-Policy` (per-request nonce), `Strict-Transport-Security` (2 years, effective over HTTPS), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY` plus `frame-ancestors 'none'`, `Permissions-Policy` disabling camera, microphone, geolocation and payment, `Cross-Origin-Opener-Policy: same-origin`.

CSP note: `style-src` allows `'unsafe-inline'` because `next/image` and the animation library set inline `style` attributes. Inline **scripts** are not allowed.

## Privacy and patient data

- Collected: name, phone, optional email, treatment, preferred date and time, optional message, consent timestamp. No medical history is requested.
- IP addresses are never stored; a salted SHA-256 hash is used only for rate limiting and expires after a day.
- No analytics or third-party scripts are loaded. Patient data never appears in URLs (searches use names or phone fragments typed by staff only within the authenticated admin area, which is `noindex` and `no-store`).
- **Retention:** the draft privacy policy states that requests not leading to a visit are deleted after 12 months. To apply it, run periodically in the SQL Editor:
  ```sql
  delete from public.appointments
  where created_at < now() - interval '12 months' and status in ('NEW', 'CONTACTED', 'CANCELLED');
  ```
- **Deletion on request:** an OWNER or ADMIN deletes the record from the appointment detail page (type DELETE to confirm). Deletion is permanent.
- Privacy Policy and Terms pages are drafts and must be reviewed by a qualified lawyer (e.g. against India's DPDP Act 2023). ClinicFlow does not claim legal compliance or certification.

## Provisioning and secrets handling

- Admins are created only through `provision_staff_user()`: from the Supabase SQL Editor, or with `scripts/provision-admin.mjs` using the service-role key from a trusted machine.
- The deployed app needs no secret environment variables. The Supabase URL and anon key defaults in `src/lib/config.ts` are public by design (RLS protects data).
- If the service-role key leaks: rotate it in Supabase (it is not stored in Vercel). To rotate the rate-limit salt: `update private.app_secrets set value = encode(extensions.gen_random_bytes(32), 'hex') where name = 'rate_limit_salt';` (harmless, resets counters).

## Dependency security

`npm audit` reported **0 vulnerabilities** on 14 December 2026. Re-run `npm audit` before each release and update dependencies regularly.

## Known security limitations

See [KNOWN-LIMITATIONS.md](KNOWN-LIMITATIONS.md). Notably: no multi-factor authentication for staff yet (Supabase supports TOTP and it is the recommended next step), and no audit log of who changed a status.
