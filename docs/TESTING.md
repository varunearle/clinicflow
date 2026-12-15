# Testing

## How to run

```bash
npx supabase start                 # local Supabase with migrations + seed
npm run typecheck
npm run lint
npm run format:check
npm test                           # unit tests
npm run build && npm start &       # production build, served on :3000
npm run test:integration           # RLS, tenant isolation, storage, API (needs Supabase + running app)
npm run test:e2e                   # Playwright, system Chrome (PW_CHANNEL=chromium to use bundled Chromium)
npm run check:secrets              # scan browser bundle for server secrets (after build)
npm audit
```

Integration and e2e tests create their own clinics, users and records and delete them afterwards. They never use real patient data.

## Latest results (15 December 2026, local Supabase + local production build)

| Check                                     | Result                                                      |
| ----------------------------------------- | ----------------------------------------------------------- |
| TypeScript (`strict`)                     | Pass                                                        |
| ESLint                                    | Pass                                                        |
| Production build                          | Pass                                                        |
| Unit tests (Vitest)                       | **52 / 52 passed**                                          |
| Integration tests (Vitest, real Supabase) | **44 / 44 passed**                                          |
| End-to-end tests (Playwright, Chrome)     | **32 / 32 passed** (incl. axe-core WCAG 2.1 AA on 11 pages) |
| Browser bundle secret scan                | Pass (22 files, no secrets)                                 |
| `npm audit`                               | 0 vulnerabilities                                           |

Live production (15 December 2026, https://clinicflow-3uok.vercel.app): booking → admin → status/notes → delete → logout flow, clinic settings edit (and restore), demo contact dialogs, 5 viewport widths, no console errors: all passed.

Lighthouse 13.8 on the live home page (single runs, so expect a few points of variation): mobile performance 94, desktop performance 100; accessibility 100, best practices 100 on both. SEO 69 is intentional: demo pages carry `noindex`. Real clinics (`is_demo = false`) are indexable. Desktop CLS went from 0.35 to 0 after the streaming fix; server response time from 1 to 3 s to about 0.5 s after moving functions to Mumbai.

## What is covered

**Functional:** home page loads without errors; desktop and mobile navigation; all eight treatments and doctor profiles render; contact, directions, privacy and terms links; WhatsApp link format and safety; client-side validation messages tied to fields; a valid booking reaches the database with status NEW and the correct treatment; invalid enquiries rejected with field errors; duplicate submission stored once; admin login; generic error on bad credentials; unauthenticated access to every admin route redirected; admin sees enquiries; search by name and by phone; filter by status; status and notes persist after reload and in the database; staff cannot see the delete control; delete requires typed confirmation; logout ends the session; unknown appointment ids show not found.

**Security:** anonymous users cannot read or insert appointments, read memberships or rate limits, call the rate-limit function, see inactive or unapproved content, or modify public content; Clinic A users cannot read, filter for, update or delete Clinic B appointments, notes, members or statistics, or edit Clinic B content; another clinic's service cannot be attached to an appointment; users without membership see nothing; STAFF can update status/notes but not delete; no one can rewrite patient fields or move a record between clinics; users cannot promote themselves, join another clinic or add members; public sign-up disabled and the Admin API cannot create accounts outside `provision_staff_user()` (lockdown trigger); anonymous and signed-in users cannot call `provision_staff_user()` or read the private schema; `rate_limit_hit()` only accepts its fixed buckets; `submit_appointment()` rejects invalid input, past dates and other clinics' services and always stores status NEW; storage uploads limited to the clinic's own folder, to OWNER/ADMIN, to allowed image types and sizes, with traversal and nested paths rejected; private files readable only by that clinic; API rejects mass assignment, foreign services, honeypot and too-fast submissions, cross-origin and missing-origin requests, wrong content type, oversized and malformed bodies, non-POST methods; error responses leak no internals; rate limiting returns 429 after 5 requests per IP and after 3 enquiries per phone number per hour, even from different IPs; markup in patient messages is stored as inert text and not executed in the dashboard; CSP, HSTS, nosniff, referrer, permissions headers present and `X-Powered-By` absent; password reset does not reveal whether an account exists; no server secrets in the browser bundle.

**Responsive:** no horizontal overflow at 360, 390, 768, 1024 and 1440 px on home, treatments, book, privacy, admin login, admin overview, appointments and settings; admin mobile navigation works.

**Unit:** Indian and international phone normalisation and rejection cases, WhatsApp and tel link generation, appointment schema (past, impossible, malformed and far-future dates, invalid phone/email, markup in names, length limits, consent, unknown fields), text sanitisation, timezone-aware dates.

## Not yet measured

Lighthouse / Core Web Vitals and screen-reader testing with a real assistive technology have not been run. No scores are claimed.
