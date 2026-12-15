-- =============================================================================
-- ClinicFlow: onboard a new clinic. Run in Supabase > SQL Editor.
-- 1. Replace every <...> value. Use ONLY details the clinic has given you.
-- 2. Run the whole script once. It is wrapped in a transaction.
-- 3. Deploy the site with CLINIC_SLUG set to the slug below (see docs/CUSTOMIZING.md).
-- =============================================================================
begin;

with new_clinic as (
  insert into public.clinics (
    name, slug, tagline, description, phone, email, whatsapp_number, whatsapp_message,
    address, city, state, postal_code, maps_url, brand_color, opening_hours, is_demo
  ) values (
    '<Clinic name>',
    '<clinic-slug>',                      -- lowercase letters, digits and hyphens, e.g. smile-care-pune
    '<One-line tagline>',
    '<Short introduction to the clinic>',
    '<+91 20 1234 5678>',                 -- or null
    '<frontdesk@clinic.in>',              -- or null
    '<919876543210>',                     -- WhatsApp digits with country code, or null
    'Hello, I would like to enquire about an appointment.',
    '<Street address>', '<City>', '<State>', '<PIN>',
    null,                                 -- Google Maps link, or null
    null,                                 -- brand colour like '#1d4ed8', or null for teal
    '[{"day":"Monday","open":"09:30","close":"19:00"},
      {"day":"Tuesday","open":"09:30","close":"19:00"},
      {"day":"Wednesday","open":"09:30","close":"19:00"},
      {"day":"Thursday","open":"09:30","close":"19:00"},
      {"day":"Friday","open":"09:30","close":"19:00"},
      {"day":"Saturday","open":"10:00","close":"16:00"},
      {"day":"Sunday","closed":true}]'::jsonb,
    false
  )
  returning id
),
new_services as (
  insert into public.services (clinic_id, name, slug, description, display_order)
  select id, s.name, s.slug, s.description, s.ord from new_clinic,
  (values
    ('General Dentistry', 'general-dentistry', 'Check-ups, fillings and preventive care.', 1),
    ('Professional Teeth Cleaning', 'teeth-cleaning', 'Scaling and polishing with home-care guidance.', 2),
    ('Root Canal Treatment', 'root-canal-treatment', 'Treatment of infected tooth pulp to save the natural tooth.', 3)
    -- add or remove rows to match the clinic's real treatments
  ) as s(name, slug, description, ord)
  returning 1
)
insert into public.doctors (clinic_id, name, qualifications, specialization, display_order)
select id, d.name, d.quals, d.spec, d.ord from new_clinic,
(values
  ('<Dr. Full Name>', '<BDS, MDS (verified by the clinic)>', '<Specialisation>', 1)
) as d(name, quals, spec, ord);

-- First administrator (OWNER). Use a long random password and share it privately.
select public.provision_staff_user('<owner@clinic.in>', '<long random password>', '<clinic-slug>', 'OWNER');

commit;
