# Known limitations and open issues

Version one deliberately keeps scope tight. These are known gaps, not hidden failures.

## Product scope

- **Clinic content is edited in Supabase, not in the dashboard.** The database, RLS and storage policies already support OWNER/ADMIN editing of clinic profile, services, doctors, gallery and testimonials, but the dashboard has no editing screens yet. Content is managed through the Supabase Table Editor or SQL.
- **One clinic per deployment.** The public site shows the clinic in `CLINIC_SLUG`. Serving several clinics from one deployment (by domain or path) is a straightforward next step.
- **A staff user belongs to one clinic in the dashboard.** If a user is a member of several clinics, the dashboard uses their first membership. There is no clinic switcher.
- **No team management screen.** Staff are added and removed with the provisioning scripts.
- **No notifications.** New enquiries are not emailed or sent to WhatsApp; staff check the dashboard. (No paid APIs were used.)
- **No calendar or slot booking.** Requests are enquiries that staff confirm by phone, as specified.

## Security

- **No multi-factor authentication** for staff yet. Supabase Auth supports TOTP MFA; enabling it is the top recommendation before handling real patient data at scale.
- **No audit log** of who changed a status or deleted a record.
- **Changing password while signed in** uses Supabase's secure password change. If the session is older than 24 hours, Supabase may require recent re-authentication and the form shows a generic error; signing out and back in, or using "Forgot password", works.
- `style-src 'unsafe-inline'` in the CSP (needed for inline style attributes from `next/image` and Framer Motion). Scripts remain nonce-only.
- **Rate limiting uses the client IP from Vercel's `x-forwarded-for` header.** Behind a different proxy this header must be trusted only from the proxy.

## Content and compliance

- Demo content is clearly labelled sample content: sample doctor profiles (no real people), no contact details, no testimonials, and Unsplash photos (Unsplash License). Replace with the clinic's own verified information and photos before going live.
- Privacy Policy and Terms are drafts that need legal review.
- Structured data (`schema.org/Dentist`) is only emitted when `is_demo = false`, and demo pages are marked `noindex`.

## Testing environment notes

- Automated tests ran against a local Supabase stack (same migrations) and a local production build. In the build sandbox, remote images from images.unsplash.com could not be fetched (network policy), so image rendering was not verified there; it is checked as part of the live deployment.
- Lighthouse / Core Web Vitals scores have not been measured yet; no score is claimed.
- The password-reset email link itself was not exercised end to end (email delivery needs SMTP); the request step and the no-enumeration behaviour are tested.
