-- ClinicFlow DEMONSTRATION seed data.
-- Everything here is clearly labelled sample content. It contains no real
-- patients, no real doctors and no real contact details. Replace it with the
-- clinic's verified information before going live (see docs/SETUP.md).
-- Images: Unsplash License (free for commercial use), hotlinked from images.unsplash.com.

insert into public.clinics (
  id, name, slug, tagline, hero_image_url, description, mission, care_approach, facilities,
  phone, email, whatsapp_number, whatsapp_message, address, city, state, postal_code, country,
  maps_url, opening_hours, is_demo
) values (
  '00000000-0000-4000-8000-000000000001',
  'ClinicFlow Demo Dental',
  'demo-dental',
  'Thoughtful, unhurried dental care for the whole family.',
  'https://images.unsplash.com/photo-1629909613654-28e377c37b09',
  'This is a demonstration clinic profile used to showcase ClinicFlow. Every clinic using ClinicFlow replaces this text with its own introduction, team and services.',
  'To make dental visits calm, transparent and easy to plan, from the first enquiry to follow-up care.',
  'Every visit starts with a conversation. We explain what we see, talk through options and costs before treatment, and agree a plan together.',
  array['Sterilisation area with documented protocols', 'Digital X-ray imaging', 'Comfortable, accessible waiting area', 'Dedicated consultation room'],
  null, null, null,
  'Hello, I would like to enquire about an appointment.',
  null, 'Bengaluru', 'Karnataka', null, 'IN', null,
  '[{"day":"Monday","open":"09:30","close":"19:00"},
    {"day":"Tuesday","open":"09:30","close":"19:00"},
    {"day":"Wednesday","open":"09:30","close":"19:00"},
    {"day":"Thursday","open":"09:30","close":"19:00"},
    {"day":"Friday","open":"09:30","close":"19:00"},
    {"day":"Saturday","open":"10:00","close":"16:00"},
    {"day":"Sunday","closed":true}]'::jsonb,
  true
);

insert into public.services (clinic_id, name, slug, description, image_url, price_min, price_max, duration_minutes, display_order) values
('00000000-0000-4000-8000-000000000001', 'Dental Implants', 'dental-implants',
 'Replacement of missing teeth with an implant-supported crown, planned after a clinical examination and imaging.',
 'https://images.unsplash.com/photo-1593022356769-11f762e25ed9', null, null, null, 1),
('00000000-0000-4000-8000-000000000001', 'Root Canal Treatment', 'root-canal-treatment',
 'Treatment of infected or inflamed tooth pulp to help preserve the natural tooth.',
 'https://images.unsplash.com/photo-1588776814546-1ffcf47267a5', null, null, 60, 2),
('00000000-0000-4000-8000-000000000001', 'Teeth Whitening', 'teeth-whitening',
 'Professionally supervised whitening after an assessment of suitability.',
 'https://images.unsplash.com/photo-1677026010083-78ec7f1b84ed', null, null, 60, 3),
('00000000-0000-4000-8000-000000000001', 'Braces and Aligners', 'braces-and-aligners',
 'Orthodontic options including fixed braces and clear aligners, discussed at a consultation.',
 'https://images.unsplash.com/photo-1609840114035-3c981b782dfe', null, null, 45, 4),
('00000000-0000-4000-8000-000000000001', 'Professional Teeth Cleaning', 'teeth-cleaning',
 'Scaling and polishing to remove plaque and tartar, with home-care guidance.',
 'https://images.unsplash.com/photo-1766338390573-ec092d69cdcb', null, null, 45, 5),
('00000000-0000-4000-8000-000000000001', 'General Dentistry', 'general-dentistry',
 'Check-ups, fillings and preventive care for adults and children.',
 'https://images.unsplash.com/photo-1606811971618-4486d14f3f99', null, null, 30, 6),
('00000000-0000-4000-8000-000000000001', 'Tooth Extraction', 'tooth-extraction',
 'Removal of teeth that cannot be restored, including assessment of wisdom teeth.',
 'https://images.unsplash.com/photo-1600170311833-c2cf5280ce49', null, null, 45, 7),
('00000000-0000-4000-8000-000000000001', 'Cosmetic Dentistry', 'cosmetic-dentistry',
 'Options such as veneers and bonding to improve the appearance of your smile.',
 'https://images.unsplash.com/photo-1489278353717-f64c6ee8a4d2', null, null, null, 8);

-- Sample doctor profiles: NOT real people. Clearly labelled for the demo.
insert into public.doctors (clinic_id, name, qualifications, specialization, experience_years, biography, image_url, display_order) values
('00000000-0000-4000-8000-000000000001', 'Sample Doctor Profile', 'Qualifications are added by the clinic', 'General Dentistry', null,
 'This is a placeholder profile showing how a dentist''s photo, qualifications and biography appear. Clinics add their own verified team details.', null, 1),
('00000000-0000-4000-8000-000000000001', 'Sample Specialist Profile', 'Qualifications are added by the clinic', 'Orthodontics', null,
 'This is a placeholder profile. Experience and qualifications are only shown once the clinic has verified them.', null, 2);

insert into public.clinic_gallery (clinic_id, image_url, caption, category, display_order) values
('00000000-0000-4000-8000-000000000001', 'https://images.unsplash.com/photo-1629909614456-6b1c5c94cecc', 'Waiting area with seating and plants (sample photo)', 'Reception', 1),
('00000000-0000-4000-8000-000000000001', 'https://images.unsplash.com/photo-1598256989800-fe5f95da9787', 'Dental chair and equipment in a bright treatment room (sample photo)', 'Treatment rooms', 2),
('00000000-0000-4000-8000-000000000001', 'https://images.unsplash.com/photo-1704455306251-b4634215d98f', 'Consultation room with desk and chairs (sample photo)', 'Consultation', 3),
('00000000-0000-4000-8000-000000000001', 'https://images.unsplash.com/photo-1643660526741-094639fbe53a', 'Treatment room with dental chair (sample photo)', 'Treatment rooms', 4),
('00000000-0000-4000-8000-000000000001', 'https://images.unsplash.com/photo-1777331903190-341a3dd0441b', 'Dentist talking with a patient (sample photo)', 'Care', 5),
('00000000-0000-4000-8000-000000000001', 'https://images.unsplash.com/photo-1663755489920-5e09f66d011a', 'Dental examination in progress (sample photo)', 'Care', 6);

-- No testimonials are seeded: ClinicFlow never shows invented reviews.
