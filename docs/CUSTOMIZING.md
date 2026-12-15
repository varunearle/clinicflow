# Customising ClinicFlow for a new clinic

ClinicFlow is one codebase and one database that serves many clinics. Every row (services, doctors, gallery, testimonials, appointments, staff) belongs to a clinic, and Row Level Security keeps clinics apart: staff of one clinic can never read or change another clinic's data (covered by the integration tests).

Each clinic gets its own website deployment that shows the clinic named in `CLINIC_SLUG`.

## What the clinic can change itself (Admin > Clinic settings)

OWNER and ADMIN users can edit, without any technical help:

- clinic name, tagline and introduction
- phone, email, WhatsApp number and greeting message
- address, Google Maps link and map embed
- opening hours for each day
- brand accent colour (only colours dark enough for white text are accepted)

STAFF users can see these settings but not change them. Changes appear on the public website immediately.

## Onboarding a new clinic (about 15 minutes)

1. **Collect real details** from the clinic: name, address, phone, WhatsApp, email, hours, treatments, doctors with verified qualifications, logo and photos they own or have rights to. Never invent doctors, qualifications, reviews or statistics.
2. **Create the clinic.** Open `supabase/templates/new-clinic.sql`, replace every `<...>` value and run it in Supabase > SQL Editor. It creates the clinic, its treatments, its doctors and the OWNER login in one transaction.
3. **Photos and logo.** In Supabase > Storage > `clinic-media`, upload into a folder named after the clinic's id (`<clinic_id>/logo.png`). Copy the public URL into `clinics.logo_url`, `clinics.hero_image_url`, `doctors.image_url`, `services.image_url` or a new `clinic_gallery` row (Table Editor). Only JPEG, PNG, WebP and AVIF up to 5 MB are accepted.
4. **Deploy the website.** In Vercel: Add New > Project > import `varunearle/clinicflow` again (a second project from the same repository) and add one environment variable: `CLINIC_SLUG=<clinic-slug>`. Deploy. Optionally add the clinic's own domain under Settings > Domains and set `NEXT_PUBLIC_SITE_URL` to it.
5. **Auth email links.** If the clinic will use "Forgot password", add `https://<their-domain>/**` to Supabase > Authentication > URL Configuration > Redirect URLs.
6. **Hand over.** Send the owner their login privately and ask them to change the password in Account settings, then review the Clinic settings page together.

## Testimonials

Only add a testimonial when the patient has given written permission. In the Table Editor set `permission_confirmed = true` and then `is_approved = true` (the database refuses approval without permission). Use the name format the patient agreed to, for example "Priya S.".

## Stronger isolation (optional)

For a clinic that requires its data in a completely separate database, create a new Supabase project, apply `supabase/migrations/*` in order, run the template there, and set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` on that clinic's Vercel project. No code changes are needed.

## Removing a clinic

Export its appointments first if the clinic asks for them. Then `delete from public.clinics where slug = '<clinic-slug>';` removes the clinic and all of its rows (cascade). Remove its users with `scripts/remove-admin.mjs --delete-user` and its storage folder in Supabase > Storage. This is permanent.
