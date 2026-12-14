-- ClinicFlow core schema
-- Multi-tenant: every application row belongs to exactly one clinic.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type public.clinic_role as enum ('OWNER', 'ADMIN', 'STAFF');
create type public.appointment_status as enum ('NEW', 'CONTACTED', 'CONFIRMED', 'COMPLETED', 'CANCELLED');

-- ---------------------------------------------------------------------------
-- updated_at trigger helper
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- clinics
-- ---------------------------------------------------------------------------
create table public.clinics (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 60),
  tagline text check (char_length(tagline) <= 200),
  logo_url text,
  hero_image_url text,
  description text check (char_length(description) <= 2000),
  mission text check (char_length(mission) <= 2000),
  care_approach text check (char_length(care_approach) <= 2000),
  facilities text[] not null default '{}',
  phone text check (char_length(phone) <= 20),
  email text check (char_length(email) <= 254),
  whatsapp_number text check (whatsapp_number ~ '^[1-9][0-9]{7,14}$'),
  whatsapp_message text check (char_length(whatsapp_message) <= 300),
  address text check (char_length(address) <= 300),
  city text check (char_length(city) <= 100),
  state text check (char_length(state) <= 100),
  postal_code text check (char_length(postal_code) <= 20),
  country text not null default 'IN' check (char_length(country) = 2),
  maps_url text check (maps_url is null or maps_url ~ '^https://'),
  maps_embed_url text check (maps_embed_url is null or maps_embed_url ~ '^https://www\.google\.com/maps/embed'),
  -- e.g. [{"day":"Monday","open":"09:00","close":"19:00"},{"day":"Sunday","closed":true}]
  opening_hours jsonb not null default '[]'::jsonb check (jsonb_typeof(opening_hours) = 'array'),
  timezone text not null default 'Asia/Kolkata' check (char_length(timezone) <= 64),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger clinics_updated_at before update on public.clinics
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- clinic_users (membership + role)
-- ---------------------------------------------------------------------------
create table public.clinic_users (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.clinic_role not null default 'STAFF',
  created_at timestamptz not null default now(),
  unique (clinic_id, user_id)
);
create index clinic_users_user_id_idx on public.clinic_users(user_id);

-- ---------------------------------------------------------------------------
-- doctors
-- ---------------------------------------------------------------------------
create table public.doctors (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 120),
  qualifications text check (char_length(qualifications) <= 300),
  specialization text check (char_length(specialization) <= 200),
  experience_years int check (experience_years between 0 and 80),
  biography text check (char_length(biography) <= 2000),
  image_url text,
  display_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index doctors_clinic_idx on public.doctors(clinic_id, display_order);
create trigger doctors_updated_at before update on public.doctors
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- services
-- ---------------------------------------------------------------------------
create table public.services (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 120),
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text check (char_length(description) <= 1000),
  image_url text,
  price_min numeric(10,2) check (price_min >= 0),
  price_max numeric(10,2) check (price_max >= 0),
  currency text not null default 'INR' check (char_length(currency) = 3),
  duration_minutes int check (duration_minutes between 5 and 600),
  is_active boolean not null default true,
  display_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (clinic_id, slug),
  -- lets appointments reference (clinic_id, service_id) so a service from
  -- another clinic can never be attached to an appointment
  unique (clinic_id, id),
  check (price_max is null or price_min is null or price_max >= price_min)
);
create index services_clinic_idx on public.services(clinic_id, display_order);
create trigger services_updated_at before update on public.services
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- appointments (patient enquiries; never publicly readable)
-- ---------------------------------------------------------------------------
create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  patient_name text not null check (char_length(patient_name) between 2 and 100),
  phone text not null check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  email text check (char_length(email) <= 254),
  service_id uuid,
  preferred_date date not null,
  preferred_time text not null check (preferred_time in ('MORNING', 'AFTERNOON', 'EVENING')),
  message text check (char_length(message) <= 1000),
  status public.appointment_status not null default 'NEW',
  admin_notes text check (char_length(admin_notes) <= 4000),
  consent_at timestamptz not null,
  submission_fingerprint text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (clinic_id, service_id) references public.services(clinic_id, id) on delete set null (service_id)
);
create index appointments_clinic_created_idx on public.appointments(clinic_id, created_at desc);
create index appointments_clinic_status_idx on public.appointments(clinic_id, status);
create index appointments_clinic_date_idx on public.appointments(clinic_id, preferred_date);
create index appointments_fingerprint_idx on public.appointments(submission_fingerprint, created_at desc);
create trigger appointments_updated_at before update on public.appointments
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- testimonials (only clinic-provided, approved, with permission)
-- ---------------------------------------------------------------------------
create table public.testimonials (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  patient_display_name text not null check (char_length(patient_display_name) between 1 and 80),
  content text not null check (char_length(content) between 10 and 1000),
  rating int check (rating between 1 and 5),
  is_approved boolean not null default false,
  permission_confirmed boolean not null default false,
  created_at timestamptz not null default now(),
  -- a testimonial can only be published when the clinic confirms permission
  check (not is_approved or permission_confirmed)
);
create index testimonials_clinic_idx on public.testimonials(clinic_id);

-- ---------------------------------------------------------------------------
-- clinic_gallery
-- ---------------------------------------------------------------------------
create table public.clinic_gallery (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  image_url text not null,
  caption text not null check (char_length(caption) between 3 and 200), -- doubles as alt text
  category text check (char_length(category) <= 60),
  display_order int not null default 0,
  created_at timestamptz not null default now()
);
create index clinic_gallery_clinic_idx on public.clinic_gallery(clinic_id, display_order);

-- ---------------------------------------------------------------------------
-- rate_limits (server-only, used by the public enquiry endpoint)
-- ---------------------------------------------------------------------------
create table public.rate_limits (
  key text not null,
  window_start timestamptz not null,
  count int not null default 0,
  primary key (key, window_start)
);
