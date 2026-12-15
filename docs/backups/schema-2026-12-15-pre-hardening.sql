--
-- PostgreSQL database dump
--

\restrict Y06RYhEC2WAEvm52lCNX48KEsvJWwWfyKJ0DdroOwGuevH7wN9k7FQ3DY8RhS5e

-- Dumped from database version 17.11
-- Dumped by pg_dump version 17.11

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: private; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA private;


--
-- Name: public; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA public;


--
-- Name: SCHEMA public; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON SCHEMA public IS 'standard public schema';


--
-- Name: appointment_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.appointment_status AS ENUM (
    'NEW',
    'CONTACTED',
    'CONFIRMED',
    'COMPLETED',
    'CANCELLED'
);


--
-- Name: clinic_role; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.clinic_role AS ENUM (
    'OWNER',
    'ADMIN',
    'STAFF'
);


--
-- Name: appointment_stats(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.appointment_stats(p_clinic_id uuid) RETURNS TABLE(status public.appointment_status, total bigint)
    LANGUAGE sql STABLE
    SET search_path TO ''
    AS $$
  select a.status, count(*) from public.appointments a
  where a.clinic_id = p_clinic_id
  group by a.status;
$$;


--
-- Name: block_unprovisioned_signups(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.block_unprovisioned_signups() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
begin
  if coalesce(current_setting('clinicflow.provisioning', true), '') <> 'on' then
    raise exception 'Sign-ups are disabled. Staff accounts are created by the clinic administrator.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;


--
-- Name: check_rate_limit(text, integer, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.check_rate_limit(p_key text, p_limit integer, p_window_seconds integer) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_window timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  v_count int;
begin
  insert into public.rate_limits as rl (key, window_start, count)
  values (p_key, v_window, 1)
  on conflict (key, window_start) do update set count = rl.count + 1
  returning count into v_count;

  -- opportunistic cleanup of stale windows
  delete from public.rate_limits where window_start < now() - interval '1 day';

  return v_count <= p_limit;
end;
$$;


--
-- Name: has_clinic_role(uuid, public.clinic_role[]); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.has_clinic_role(p_clinic_id uuid, p_roles public.clinic_role[]) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select exists (
    select 1 from public.clinic_users cu
    where cu.clinic_id = p_clinic_id
      and cu.user_id = auth.uid()
      and cu.role = any(p_roles)
  );
$$;


--
-- Name: is_clinic_member(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.is_clinic_member(p_clinic_id uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select exists (
    select 1 from public.clinic_users cu
    where cu.clinic_id = p_clinic_id and cu.user_id = auth.uid()
  );
$$;


--
-- Name: provision_staff_user(text, text, text, public.clinic_role); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.provision_staff_user(p_email text, p_password text, p_clinic_slug text, p_role public.clinic_role DEFAULT 'STAFF'::public.clinic_role) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $_$
declare
  v_email text := lower(btrim(p_email));
  v_user_id uuid;
  v_clinic_id uuid;
begin
  if v_email is null or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'invalid email' using errcode = '22023';
  end if;
  if p_password is null or char_length(p_password) < 10 then
    raise exception 'password must be at least 10 characters' using errcode = '22023';
  end if;

  select id into v_clinic_id from public.clinics where slug = p_clinic_slug;
  if v_clinic_id is null then
    raise exception 'clinic not found' using errcode = '22023';
  end if;

  select id into v_user_id from auth.users where email = v_email and deleted_at is null limit 1;

  if v_user_id is null then
    v_user_id := gen_random_uuid();
    perform set_config('clinicflow.provisioning', 'on', true);

    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change,
      email_change_token_current, phone_change, phone_change_token, reauthentication_token
    ) values (
      '00000000-0000-0000-0000-000000000000', v_user_id, 'authenticated', 'authenticated', v_email,
      extensions.crypt(p_password, extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now(),
      '', '', '', '', '', '', '', ''
    );

    insert into auth.identities (
      id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at
    ) values (
      gen_random_uuid(), v_user_id, v_user_id::text, 'email',
      jsonb_build_object('sub', v_user_id::text, 'email', v_email, 'email_verified', true),
      now(), now(), now()
    );

    perform set_config('clinicflow.provisioning', 'off', true);
  else
    update auth.users
      set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')),
          email_confirmed_at = coalesce(email_confirmed_at, now()),
          updated_at = now()
      where id = v_user_id;
  end if;

  insert into public.clinic_users (clinic_id, user_id, role)
  values (v_clinic_id, v_user_id, p_role)
  on conflict (clinic_id, user_id) do update set role = excluded.role;

  return v_user_id;
end;
$_$;


--
-- Name: rate_limit_hit(text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.rate_limit_hit(p_bucket text, p_identifier text) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_limit int;
  v_window_seconds int;
  v_salt text;
  v_key text;
  v_window timestamptz;
  v_count int;
begin
  case p_bucket
    when 'appointment' then v_limit := 5;  v_window_seconds := 600;
    when 'login'       then v_limit := 20; v_window_seconds := 900;
    when 'reset'       then v_limit := 5;  v_window_seconds := 3600;
    else raise exception 'unknown rate limit bucket' using errcode = '22023';
  end case;

  if p_identifier is null or char_length(p_identifier) = 0 or char_length(p_identifier) > 200 then
    raise exception 'invalid identifier' using errcode = '22023';
  end if;

  select value into v_salt from private.app_secrets where name = 'rate_limit_salt';
  v_key := p_bucket || ':' || encode(extensions.digest(v_salt || ':' || p_identifier, 'sha256'), 'hex');
  v_window := to_timestamp(floor(extract(epoch from now()) / v_window_seconds) * v_window_seconds);

  insert into public.rate_limits as rl (key, window_start, count)
  values (v_key, v_window, 1)
  on conflict (key, window_start) do update set count = rl.count + 1
  returning count into v_count;

  -- Opportunistic cleanup of expired windows (bounded, cheap).
  if random() < 0.02 then
    delete from public.rate_limits where window_start < now() - interval '1 day';
  end if;

  return v_count <= v_limit;
end;
$$;


--
-- Name: set_updated_at(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.set_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
begin
  new.updated_at = now();
  return new;
end;
$$;


--
-- Name: storage_clinic_id(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.storage_clinic_id(p_name text) RETURNS uuid
    LANGUAGE plpgsql IMMUTABLE
    SET search_path TO ''
    AS $_$
declare
  v_parts text[] := string_to_array(p_name, '/');
begin
  if array_length(v_parts, 1) <> 2 or v_parts[2] = '' or v_parts[2] like '.%' then
    return null;
  end if;
  if v_parts[1] !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return null;
  end if;
  return v_parts[1]::uuid;
end;
$_$;


--
-- Name: submit_appointment(text, text, text, text, uuid, date, text, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.submit_appointment(p_clinic_slug text, p_patient_name text, p_phone text, p_email text, p_service_id uuid, p_preferred_date date, p_preferred_time text, p_message text, p_client_key text) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $_$
declare
  v_clinic public.clinics%rowtype;
  v_today date;
  v_name text := btrim(coalesce(p_patient_name, ''));
  v_email text := nullif(lower(btrim(coalesce(p_email, ''))), '');
  v_message text := nullif(btrim(coalesce(p_message, '')), '');
  v_fingerprint text;
  v_salt text;
  v_window timestamptz;
  v_count int;
begin
  select * into v_clinic from public.clinics where slug = p_clinic_slug;
  if not found then
    return 'invalid';
  end if;

  v_today := (now() at time zone v_clinic.timezone)::date;

  if char_length(v_name) not between 2 and 100
     or v_name !~ '^[[:alpha:]][[:alpha:][:space:].''-]*$'
     or p_phone is null or p_phone !~ '^\+[1-9][0-9]{7,14}$'
     or (v_email is not null and (char_length(v_email) > 254 or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'))
     or p_preferred_date is null or p_preferred_date < v_today or p_preferred_date > v_today + 180
     or p_preferred_time is null or p_preferred_time not in ('MORNING', 'AFTERNOON', 'EVENING')
     or (v_message is not null and char_length(v_message) > 1000)
     or p_service_id is null
  then
    return 'invalid';
  end if;

  -- Per-client limit (the web app passes the caller's IP).
  if not public.rate_limit_hit('appointment', coalesce(nullif(p_client_key, ''), 'unknown')) then
    return 'rate_limited';
  end if;

  -- Per-phone and per-clinic limits that a direct API caller cannot sidestep.
  select value into v_salt from private.app_secrets where name = 'rate_limit_salt';
  v_window := to_timestamp(floor(extract(epoch from now()) / 3600) * 3600);
  insert into public.rate_limits as rl (key, window_start, count)
  values ('appointment-phone:' || encode(extensions.digest(v_salt || ':' || v_clinic.id::text || ':' || p_phone, 'sha256'), 'hex'), v_window, 1)
  on conflict (key, window_start) do update set count = rl.count + 1
  returning count into v_count;
  if v_count > 3 then
    return 'rate_limited';
  end if;

  v_window := to_timestamp(floor(extract(epoch from now()) / 600) * 600);
  insert into public.rate_limits as rl (key, window_start, count)
  values ('appointment-clinic:' || v_clinic.id::text, v_window, 1)
  on conflict (key, window_start) do update set count = rl.count + 1
  returning count into v_count;
  if v_count > 50 then
    return 'rate_limited';
  end if;

  if not exists (
    select 1 from public.services s
    where s.id = p_service_id and s.clinic_id = v_clinic.id and s.is_active
  ) then
    return 'invalid_service';
  end if;

  v_fingerprint := encode(extensions.digest(
    v_clinic.id::text || '|' || p_phone || '|' || p_preferred_date::text || '|' || p_service_id::text, 'sha256'), 'hex');

  if exists (
    select 1 from public.appointments a
    where a.submission_fingerprint = v_fingerprint and a.created_at >= now() - interval '15 minutes'
  ) then
    return 'duplicate';
  end if;

  insert into public.appointments (
    clinic_id, patient_name, phone, email, service_id, preferred_date, preferred_time,
    message, status, consent_at, submission_fingerprint
  ) values (
    v_clinic.id, v_name, p_phone, v_email, p_service_id, p_preferred_date, p_preferred_time,
    v_message, 'NEW', now(), v_fingerprint
  );
  return 'created';
end;
$_$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: app_secrets; Type: TABLE; Schema: private; Owner: -
--

CREATE TABLE private.app_secrets (
    name text NOT NULL,
    value text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: appointments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.appointments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    clinic_id uuid NOT NULL,
    patient_name text NOT NULL,
    phone text NOT NULL,
    email text,
    service_id uuid,
    preferred_date date NOT NULL,
    preferred_time text NOT NULL,
    message text,
    status public.appointment_status DEFAULT 'NEW'::public.appointment_status NOT NULL,
    admin_notes text,
    consent_at timestamp with time zone NOT NULL,
    submission_fingerprint text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT appointments_admin_notes_check CHECK ((char_length(admin_notes) <= 4000)),
    CONSTRAINT appointments_email_check CHECK ((char_length(email) <= 254)),
    CONSTRAINT appointments_message_check CHECK ((char_length(message) <= 1000)),
    CONSTRAINT appointments_patient_name_check CHECK (((char_length(patient_name) >= 2) AND (char_length(patient_name) <= 100))),
    CONSTRAINT appointments_phone_check CHECK ((phone ~ '^\+[1-9][0-9]{7,14}$'::text)),
    CONSTRAINT appointments_preferred_time_check CHECK ((preferred_time = ANY (ARRAY['MORNING'::text, 'AFTERNOON'::text, 'EVENING'::text])))
);

ALTER TABLE ONLY public.appointments FORCE ROW LEVEL SECURITY;


--
-- Name: clinic_gallery; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.clinic_gallery (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    clinic_id uuid NOT NULL,
    image_url text NOT NULL,
    caption text NOT NULL,
    category text,
    display_order integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT clinic_gallery_caption_check CHECK (((char_length(caption) >= 3) AND (char_length(caption) <= 200))),
    CONSTRAINT clinic_gallery_category_check CHECK ((char_length(category) <= 60))
);

ALTER TABLE ONLY public.clinic_gallery FORCE ROW LEVEL SECURITY;


--
-- Name: clinic_users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.clinic_users (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    clinic_id uuid NOT NULL,
    user_id uuid NOT NULL,
    role public.clinic_role DEFAULT 'STAFF'::public.clinic_role NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.clinic_users FORCE ROW LEVEL SECURITY;


--
-- Name: clinics; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.clinics (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    slug text NOT NULL,
    tagline text,
    logo_url text,
    hero_image_url text,
    description text,
    mission text,
    care_approach text,
    facilities text[] DEFAULT '{}'::text[] NOT NULL,
    phone text,
    email text,
    whatsapp_number text,
    whatsapp_message text,
    address text,
    city text,
    state text,
    postal_code text,
    country text DEFAULT 'IN'::text NOT NULL,
    maps_url text,
    maps_embed_url text,
    opening_hours jsonb DEFAULT '[]'::jsonb NOT NULL,
    timezone text DEFAULT 'Asia/Kolkata'::text NOT NULL,
    is_demo boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT clinics_address_check CHECK ((char_length(address) <= 300)),
    CONSTRAINT clinics_care_approach_check CHECK ((char_length(care_approach) <= 2000)),
    CONSTRAINT clinics_city_check CHECK ((char_length(city) <= 100)),
    CONSTRAINT clinics_country_check CHECK ((char_length(country) = 2)),
    CONSTRAINT clinics_description_check CHECK ((char_length(description) <= 2000)),
    CONSTRAINT clinics_email_check CHECK ((char_length(email) <= 254)),
    CONSTRAINT clinics_maps_embed_url_check CHECK (((maps_embed_url IS NULL) OR (maps_embed_url ~ '^https://www\.google\.com/maps/embed'::text))),
    CONSTRAINT clinics_maps_url_check CHECK (((maps_url IS NULL) OR (maps_url ~ '^https://'::text))),
    CONSTRAINT clinics_mission_check CHECK ((char_length(mission) <= 2000)),
    CONSTRAINT clinics_name_check CHECK (((char_length(name) >= 2) AND (char_length(name) <= 120))),
    CONSTRAINT clinics_opening_hours_check CHECK ((jsonb_typeof(opening_hours) = 'array'::text)),
    CONSTRAINT clinics_phone_check CHECK ((char_length(phone) <= 20)),
    CONSTRAINT clinics_postal_code_check CHECK ((char_length(postal_code) <= 20)),
    CONSTRAINT clinics_slug_check CHECK (((slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'::text) AND (char_length(slug) <= 60))),
    CONSTRAINT clinics_state_check CHECK ((char_length(state) <= 100)),
    CONSTRAINT clinics_tagline_check CHECK ((char_length(tagline) <= 200)),
    CONSTRAINT clinics_timezone_check CHECK ((char_length(timezone) <= 64)),
    CONSTRAINT clinics_whatsapp_message_check CHECK ((char_length(whatsapp_message) <= 300)),
    CONSTRAINT clinics_whatsapp_number_check CHECK ((whatsapp_number ~ '^[1-9][0-9]{7,14}$'::text))
);

ALTER TABLE ONLY public.clinics FORCE ROW LEVEL SECURITY;


--
-- Name: doctors; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.doctors (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    clinic_id uuid NOT NULL,
    name text NOT NULL,
    qualifications text,
    specialization text,
    experience_years integer,
    biography text,
    image_url text,
    display_order integer DEFAULT 0 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT doctors_biography_check CHECK ((char_length(biography) <= 2000)),
    CONSTRAINT doctors_experience_years_check CHECK (((experience_years >= 0) AND (experience_years <= 80))),
    CONSTRAINT doctors_name_check CHECK (((char_length(name) >= 2) AND (char_length(name) <= 120))),
    CONSTRAINT doctors_qualifications_check CHECK ((char_length(qualifications) <= 300)),
    CONSTRAINT doctors_specialization_check CHECK ((char_length(specialization) <= 200))
);

ALTER TABLE ONLY public.doctors FORCE ROW LEVEL SECURITY;


--
-- Name: rate_limits; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.rate_limits (
    key text NOT NULL,
    window_start timestamp with time zone NOT NULL,
    count integer DEFAULT 0 NOT NULL
);

ALTER TABLE ONLY public.rate_limits FORCE ROW LEVEL SECURITY;


--
-- Name: services; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.services (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    clinic_id uuid NOT NULL,
    name text NOT NULL,
    slug text NOT NULL,
    description text,
    image_url text,
    price_min numeric(10,2),
    price_max numeric(10,2),
    currency text DEFAULT 'INR'::text NOT NULL,
    duration_minutes integer,
    is_active boolean DEFAULT true NOT NULL,
    display_order integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT services_check CHECK (((price_max IS NULL) OR (price_min IS NULL) OR (price_max >= price_min))),
    CONSTRAINT services_currency_check CHECK ((char_length(currency) = 3)),
    CONSTRAINT services_description_check CHECK ((char_length(description) <= 1000)),
    CONSTRAINT services_duration_minutes_check CHECK (((duration_minutes >= 5) AND (duration_minutes <= 600))),
    CONSTRAINT services_name_check CHECK (((char_length(name) >= 2) AND (char_length(name) <= 120))),
    CONSTRAINT services_price_max_check CHECK ((price_max >= (0)::numeric)),
    CONSTRAINT services_price_min_check CHECK ((price_min >= (0)::numeric)),
    CONSTRAINT services_slug_check CHECK ((slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'::text))
);

ALTER TABLE ONLY public.services FORCE ROW LEVEL SECURITY;


--
-- Name: testimonials; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.testimonials (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    clinic_id uuid NOT NULL,
    patient_display_name text NOT NULL,
    content text NOT NULL,
    rating integer,
    is_approved boolean DEFAULT false NOT NULL,
    permission_confirmed boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT testimonials_check CHECK (((NOT is_approved) OR permission_confirmed)),
    CONSTRAINT testimonials_content_check CHECK (((char_length(content) >= 10) AND (char_length(content) <= 1000))),
    CONSTRAINT testimonials_patient_display_name_check CHECK (((char_length(patient_display_name) >= 1) AND (char_length(patient_display_name) <= 80))),
    CONSTRAINT testimonials_rating_check CHECK (((rating >= 1) AND (rating <= 5)))
);

ALTER TABLE ONLY public.testimonials FORCE ROW LEVEL SECURITY;


--
-- Name: app_secrets app_secrets_pkey; Type: CONSTRAINT; Schema: private; Owner: -
--

ALTER TABLE ONLY private.app_secrets
    ADD CONSTRAINT app_secrets_pkey PRIMARY KEY (name);


--
-- Name: appointments appointments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointments
    ADD CONSTRAINT appointments_pkey PRIMARY KEY (id);


--
-- Name: clinic_gallery clinic_gallery_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clinic_gallery
    ADD CONSTRAINT clinic_gallery_pkey PRIMARY KEY (id);


--
-- Name: clinic_users clinic_users_clinic_id_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clinic_users
    ADD CONSTRAINT clinic_users_clinic_id_user_id_key UNIQUE (clinic_id, user_id);


--
-- Name: clinic_users clinic_users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clinic_users
    ADD CONSTRAINT clinic_users_pkey PRIMARY KEY (id);


--
-- Name: clinics clinics_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clinics
    ADD CONSTRAINT clinics_pkey PRIMARY KEY (id);


--
-- Name: clinics clinics_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clinics
    ADD CONSTRAINT clinics_slug_key UNIQUE (slug);


--
-- Name: doctors doctors_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.doctors
    ADD CONSTRAINT doctors_pkey PRIMARY KEY (id);


--
-- Name: rate_limits rate_limits_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rate_limits
    ADD CONSTRAINT rate_limits_pkey PRIMARY KEY (key, window_start);


--
-- Name: services services_clinic_id_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.services
    ADD CONSTRAINT services_clinic_id_id_key UNIQUE (clinic_id, id);


--
-- Name: services services_clinic_id_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.services
    ADD CONSTRAINT services_clinic_id_slug_key UNIQUE (clinic_id, slug);


--
-- Name: services services_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.services
    ADD CONSTRAINT services_pkey PRIMARY KEY (id);


--
-- Name: testimonials testimonials_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.testimonials
    ADD CONSTRAINT testimonials_pkey PRIMARY KEY (id);


--
-- Name: appointments_clinic_created_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX appointments_clinic_created_idx ON public.appointments USING btree (clinic_id, created_at DESC);


--
-- Name: appointments_clinic_date_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX appointments_clinic_date_idx ON public.appointments USING btree (clinic_id, preferred_date);


--
-- Name: appointments_clinic_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX appointments_clinic_status_idx ON public.appointments USING btree (clinic_id, status);


--
-- Name: appointments_fingerprint_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX appointments_fingerprint_idx ON public.appointments USING btree (submission_fingerprint, created_at DESC);


--
-- Name: clinic_gallery_clinic_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX clinic_gallery_clinic_idx ON public.clinic_gallery USING btree (clinic_id, display_order);


--
-- Name: clinic_users_user_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX clinic_users_user_id_idx ON public.clinic_users USING btree (user_id);


--
-- Name: doctors_clinic_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX doctors_clinic_idx ON public.doctors USING btree (clinic_id, display_order);


--
-- Name: services_clinic_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX services_clinic_idx ON public.services USING btree (clinic_id, display_order);


--
-- Name: testimonials_clinic_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX testimonials_clinic_idx ON public.testimonials USING btree (clinic_id);


--
-- Name: appointments appointments_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER appointments_updated_at BEFORE UPDATE ON public.appointments FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: clinics clinics_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER clinics_updated_at BEFORE UPDATE ON public.clinics FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: doctors doctors_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER doctors_updated_at BEFORE UPDATE ON public.doctors FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: services services_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER services_updated_at BEFORE UPDATE ON public.services FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: appointments appointments_clinic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointments
    ADD CONSTRAINT appointments_clinic_id_fkey FOREIGN KEY (clinic_id) REFERENCES public.clinics(id) ON DELETE CASCADE;


--
-- Name: appointments appointments_clinic_id_service_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointments
    ADD CONSTRAINT appointments_clinic_id_service_id_fkey FOREIGN KEY (clinic_id, service_id) REFERENCES public.services(clinic_id, id) ON DELETE SET NULL (service_id);


--
-- Name: clinic_gallery clinic_gallery_clinic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clinic_gallery
    ADD CONSTRAINT clinic_gallery_clinic_id_fkey FOREIGN KEY (clinic_id) REFERENCES public.clinics(id) ON DELETE CASCADE;


--
-- Name: clinic_users clinic_users_clinic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clinic_users
    ADD CONSTRAINT clinic_users_clinic_id_fkey FOREIGN KEY (clinic_id) REFERENCES public.clinics(id) ON DELETE CASCADE;


--
-- Name: clinic_users clinic_users_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clinic_users
    ADD CONSTRAINT clinic_users_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: doctors doctors_clinic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.doctors
    ADD CONSTRAINT doctors_clinic_id_fkey FOREIGN KEY (clinic_id) REFERENCES public.clinics(id) ON DELETE CASCADE;


--
-- Name: services services_clinic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.services
    ADD CONSTRAINT services_clinic_id_fkey FOREIGN KEY (clinic_id) REFERENCES public.clinics(id) ON DELETE CASCADE;


--
-- Name: testimonials testimonials_clinic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.testimonials
    ADD CONSTRAINT testimonials_clinic_id_fkey FOREIGN KEY (clinic_id) REFERENCES public.clinics(id) ON DELETE CASCADE;


--
-- Name: appointments; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;

--
-- Name: appointments appointments_admin_delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY appointments_admin_delete ON public.appointments FOR DELETE TO authenticated USING (public.has_clinic_role(clinic_id, ARRAY['OWNER'::public.clinic_role, 'ADMIN'::public.clinic_role]));


--
-- Name: appointments appointments_member_read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY appointments_member_read ON public.appointments FOR SELECT TO authenticated USING (public.is_clinic_member(clinic_id));


--
-- Name: appointments appointments_member_update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY appointments_member_update ON public.appointments FOR UPDATE TO authenticated USING (public.is_clinic_member(clinic_id)) WITH CHECK (public.is_clinic_member(clinic_id));


--
-- Name: clinic_gallery; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.clinic_gallery ENABLE ROW LEVEL SECURITY;

--
-- Name: clinic_users; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.clinic_users ENABLE ROW LEVEL SECURITY;

--
-- Name: clinic_users clinic_users_read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY clinic_users_read ON public.clinic_users FOR SELECT TO authenticated USING (((user_id = auth.uid()) OR public.has_clinic_role(clinic_id, ARRAY['OWNER'::public.clinic_role])));


--
-- Name: clinics; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.clinics ENABLE ROW LEVEL SECURITY;

--
-- Name: clinics clinics_admin_update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY clinics_admin_update ON public.clinics FOR UPDATE TO authenticated USING (public.has_clinic_role(id, ARRAY['OWNER'::public.clinic_role, 'ADMIN'::public.clinic_role])) WITH CHECK (public.has_clinic_role(id, ARRAY['OWNER'::public.clinic_role, 'ADMIN'::public.clinic_role]));


--
-- Name: clinics clinics_public_read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY clinics_public_read ON public.clinics FOR SELECT TO authenticated, anon USING (true);


--
-- Name: doctors; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.doctors ENABLE ROW LEVEL SECURITY;

--
-- Name: doctors doctors_admin_delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY doctors_admin_delete ON public.doctors FOR DELETE TO authenticated USING (public.has_clinic_role(clinic_id, ARRAY['OWNER'::public.clinic_role, 'ADMIN'::public.clinic_role]));


--
-- Name: doctors doctors_admin_insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY doctors_admin_insert ON public.doctors FOR INSERT TO authenticated WITH CHECK (public.has_clinic_role(clinic_id, ARRAY['OWNER'::public.clinic_role, 'ADMIN'::public.clinic_role]));


--
-- Name: doctors doctors_admin_update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY doctors_admin_update ON public.doctors FOR UPDATE TO authenticated USING (public.has_clinic_role(clinic_id, ARRAY['OWNER'::public.clinic_role, 'ADMIN'::public.clinic_role])) WITH CHECK (public.has_clinic_role(clinic_id, ARRAY['OWNER'::public.clinic_role, 'ADMIN'::public.clinic_role]));


--
-- Name: doctors doctors_public_read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY doctors_public_read ON public.doctors FOR SELECT TO authenticated, anon USING ((is_active OR public.is_clinic_member(clinic_id)));


--
-- Name: clinic_gallery gallery_admin_delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY gallery_admin_delete ON public.clinic_gallery FOR DELETE TO authenticated USING (public.has_clinic_role(clinic_id, ARRAY['OWNER'::public.clinic_role, 'ADMIN'::public.clinic_role]));


--
-- Name: clinic_gallery gallery_admin_insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY gallery_admin_insert ON public.clinic_gallery FOR INSERT TO authenticated WITH CHECK (public.has_clinic_role(clinic_id, ARRAY['OWNER'::public.clinic_role, 'ADMIN'::public.clinic_role]));


--
-- Name: clinic_gallery gallery_admin_update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY gallery_admin_update ON public.clinic_gallery FOR UPDATE TO authenticated USING (public.has_clinic_role(clinic_id, ARRAY['OWNER'::public.clinic_role, 'ADMIN'::public.clinic_role])) WITH CHECK (public.has_clinic_role(clinic_id, ARRAY['OWNER'::public.clinic_role, 'ADMIN'::public.clinic_role]));


--
-- Name: clinic_gallery gallery_public_read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY gallery_public_read ON public.clinic_gallery FOR SELECT TO authenticated, anon USING (true);


--
-- Name: rate_limits; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;

--
-- Name: services; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;

--
-- Name: services services_admin_delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY services_admin_delete ON public.services FOR DELETE TO authenticated USING (public.has_clinic_role(clinic_id, ARRAY['OWNER'::public.clinic_role, 'ADMIN'::public.clinic_role]));


--
-- Name: services services_admin_insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY services_admin_insert ON public.services FOR INSERT TO authenticated WITH CHECK (public.has_clinic_role(clinic_id, ARRAY['OWNER'::public.clinic_role, 'ADMIN'::public.clinic_role]));


--
-- Name: services services_admin_update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY services_admin_update ON public.services FOR UPDATE TO authenticated USING (public.has_clinic_role(clinic_id, ARRAY['OWNER'::public.clinic_role, 'ADMIN'::public.clinic_role])) WITH CHECK (public.has_clinic_role(clinic_id, ARRAY['OWNER'::public.clinic_role, 'ADMIN'::public.clinic_role]));


--
-- Name: services services_public_read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY services_public_read ON public.services FOR SELECT TO authenticated, anon USING ((is_active OR public.is_clinic_member(clinic_id)));


--
-- Name: testimonials; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.testimonials ENABLE ROW LEVEL SECURITY;

--
-- Name: testimonials testimonials_admin_delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY testimonials_admin_delete ON public.testimonials FOR DELETE TO authenticated USING (public.has_clinic_role(clinic_id, ARRAY['OWNER'::public.clinic_role, 'ADMIN'::public.clinic_role]));


--
-- Name: testimonials testimonials_admin_insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY testimonials_admin_insert ON public.testimonials FOR INSERT TO authenticated WITH CHECK (public.has_clinic_role(clinic_id, ARRAY['OWNER'::public.clinic_role, 'ADMIN'::public.clinic_role]));


--
-- Name: testimonials testimonials_admin_update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY testimonials_admin_update ON public.testimonials FOR UPDATE TO authenticated USING (public.has_clinic_role(clinic_id, ARRAY['OWNER'::public.clinic_role, 'ADMIN'::public.clinic_role])) WITH CHECK (public.has_clinic_role(clinic_id, ARRAY['OWNER'::public.clinic_role, 'ADMIN'::public.clinic_role]));


--
-- Name: testimonials testimonials_public_read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY testimonials_public_read ON public.testimonials FOR SELECT TO authenticated, anon USING ((is_approved OR public.is_clinic_member(clinic_id)));


--
-- Name: SCHEMA public; Type: ACL; Schema: -; Owner: -
--

GRANT USAGE ON SCHEMA public TO postgres;
GRANT USAGE ON SCHEMA public TO anon;
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT USAGE ON SCHEMA public TO service_role;


--
-- Name: FUNCTION appointment_stats(p_clinic_id uuid); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.appointment_stats(p_clinic_id uuid) TO anon;
GRANT ALL ON FUNCTION public.appointment_stats(p_clinic_id uuid) TO authenticated;
GRANT ALL ON FUNCTION public.appointment_stats(p_clinic_id uuid) TO service_role;


--
-- Name: FUNCTION block_unprovisioned_signups(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.block_unprovisioned_signups() FROM PUBLIC;
GRANT ALL ON FUNCTION public.block_unprovisioned_signups() TO service_role;


--
-- Name: FUNCTION check_rate_limit(p_key text, p_limit integer, p_window_seconds integer); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.check_rate_limit(p_key text, p_limit integer, p_window_seconds integer) FROM PUBLIC;
GRANT ALL ON FUNCTION public.check_rate_limit(p_key text, p_limit integer, p_window_seconds integer) TO service_role;


--
-- Name: FUNCTION has_clinic_role(p_clinic_id uuid, p_roles public.clinic_role[]); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.has_clinic_role(p_clinic_id uuid, p_roles public.clinic_role[]) TO anon;
GRANT ALL ON FUNCTION public.has_clinic_role(p_clinic_id uuid, p_roles public.clinic_role[]) TO authenticated;
GRANT ALL ON FUNCTION public.has_clinic_role(p_clinic_id uuid, p_roles public.clinic_role[]) TO service_role;


--
-- Name: FUNCTION is_clinic_member(p_clinic_id uuid); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.is_clinic_member(p_clinic_id uuid) TO anon;
GRANT ALL ON FUNCTION public.is_clinic_member(p_clinic_id uuid) TO authenticated;
GRANT ALL ON FUNCTION public.is_clinic_member(p_clinic_id uuid) TO service_role;


--
-- Name: FUNCTION provision_staff_user(p_email text, p_password text, p_clinic_slug text, p_role public.clinic_role); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.provision_staff_user(p_email text, p_password text, p_clinic_slug text, p_role public.clinic_role) FROM PUBLIC;
GRANT ALL ON FUNCTION public.provision_staff_user(p_email text, p_password text, p_clinic_slug text, p_role public.clinic_role) TO service_role;


--
-- Name: FUNCTION rate_limit_hit(p_bucket text, p_identifier text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.rate_limit_hit(p_bucket text, p_identifier text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.rate_limit_hit(p_bucket text, p_identifier text) TO anon;
GRANT ALL ON FUNCTION public.rate_limit_hit(p_bucket text, p_identifier text) TO authenticated;
GRANT ALL ON FUNCTION public.rate_limit_hit(p_bucket text, p_identifier text) TO service_role;


--
-- Name: FUNCTION set_updated_at(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC;
GRANT ALL ON FUNCTION public.set_updated_at() TO service_role;


--
-- Name: FUNCTION storage_clinic_id(p_name text); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.storage_clinic_id(p_name text) TO anon;
GRANT ALL ON FUNCTION public.storage_clinic_id(p_name text) TO authenticated;
GRANT ALL ON FUNCTION public.storage_clinic_id(p_name text) TO service_role;


--
-- Name: FUNCTION submit_appointment(p_clinic_slug text, p_patient_name text, p_phone text, p_email text, p_service_id uuid, p_preferred_date date, p_preferred_time text, p_message text, p_client_key text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.submit_appointment(p_clinic_slug text, p_patient_name text, p_phone text, p_email text, p_service_id uuid, p_preferred_date date, p_preferred_time text, p_message text, p_client_key text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.submit_appointment(p_clinic_slug text, p_patient_name text, p_phone text, p_email text, p_service_id uuid, p_preferred_date date, p_preferred_time text, p_message text, p_client_key text) TO anon;
GRANT ALL ON FUNCTION public.submit_appointment(p_clinic_slug text, p_patient_name text, p_phone text, p_email text, p_service_id uuid, p_preferred_date date, p_preferred_time text, p_message text, p_client_key text) TO authenticated;
GRANT ALL ON FUNCTION public.submit_appointment(p_clinic_slug text, p_patient_name text, p_phone text, p_email text, p_service_id uuid, p_preferred_date date, p_preferred_time text, p_message text, p_client_key text) TO service_role;


--
-- Name: TABLE appointments; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.appointments TO service_role;
GRANT SELECT,DELETE ON TABLE public.appointments TO authenticated;


--
-- Name: COLUMN appointments.status; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(status) ON TABLE public.appointments TO authenticated;


--
-- Name: COLUMN appointments.admin_notes; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(admin_notes) ON TABLE public.appointments TO authenticated;


--
-- Name: TABLE clinic_gallery; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.clinic_gallery TO service_role;
GRANT SELECT ON TABLE public.clinic_gallery TO anon;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.clinic_gallery TO authenticated;


--
-- Name: TABLE clinic_users; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.clinic_users TO service_role;
GRANT SELECT ON TABLE public.clinic_users TO authenticated;


--
-- Name: TABLE clinics; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.clinics TO service_role;
GRANT SELECT ON TABLE public.clinics TO anon;
GRANT SELECT ON TABLE public.clinics TO authenticated;


--
-- Name: COLUMN clinics.name; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(name) ON TABLE public.clinics TO authenticated;


--
-- Name: COLUMN clinics.tagline; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(tagline) ON TABLE public.clinics TO authenticated;


--
-- Name: COLUMN clinics.logo_url; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(logo_url) ON TABLE public.clinics TO authenticated;


--
-- Name: COLUMN clinics.hero_image_url; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(hero_image_url) ON TABLE public.clinics TO authenticated;


--
-- Name: COLUMN clinics.description; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(description) ON TABLE public.clinics TO authenticated;


--
-- Name: COLUMN clinics.mission; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(mission) ON TABLE public.clinics TO authenticated;


--
-- Name: COLUMN clinics.care_approach; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(care_approach) ON TABLE public.clinics TO authenticated;


--
-- Name: COLUMN clinics.facilities; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(facilities) ON TABLE public.clinics TO authenticated;


--
-- Name: COLUMN clinics.phone; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(phone) ON TABLE public.clinics TO authenticated;


--
-- Name: COLUMN clinics.email; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(email) ON TABLE public.clinics TO authenticated;


--
-- Name: COLUMN clinics.whatsapp_number; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(whatsapp_number) ON TABLE public.clinics TO authenticated;


--
-- Name: COLUMN clinics.whatsapp_message; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(whatsapp_message) ON TABLE public.clinics TO authenticated;


--
-- Name: COLUMN clinics.address; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(address) ON TABLE public.clinics TO authenticated;


--
-- Name: COLUMN clinics.city; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(city) ON TABLE public.clinics TO authenticated;


--
-- Name: COLUMN clinics.state; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(state) ON TABLE public.clinics TO authenticated;


--
-- Name: COLUMN clinics.postal_code; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(postal_code) ON TABLE public.clinics TO authenticated;


--
-- Name: COLUMN clinics.country; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(country) ON TABLE public.clinics TO authenticated;


--
-- Name: COLUMN clinics.maps_url; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(maps_url) ON TABLE public.clinics TO authenticated;


--
-- Name: COLUMN clinics.maps_embed_url; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(maps_embed_url) ON TABLE public.clinics TO authenticated;


--
-- Name: COLUMN clinics.opening_hours; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(opening_hours) ON TABLE public.clinics TO authenticated;


--
-- Name: TABLE doctors; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.doctors TO service_role;
GRANT SELECT ON TABLE public.doctors TO anon;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.doctors TO authenticated;


--
-- Name: TABLE rate_limits; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.rate_limits TO service_role;


--
-- Name: TABLE services; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.services TO service_role;
GRANT SELECT ON TABLE public.services TO anon;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.services TO authenticated;


--
-- Name: TABLE testimonials; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.testimonials TO service_role;
GRANT SELECT ON TABLE public.testimonials TO anon;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.testimonials TO authenticated;


--
-- Name: DEFAULT PRIVILEGES FOR SEQUENCES; Type: DEFAULT ACL; Schema: public; Owner: -
--

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON SEQUENCES TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON SEQUENCES TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON SEQUENCES TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON SEQUENCES TO service_role;


--
-- Name: DEFAULT PRIVILEGES FOR SEQUENCES; Type: DEFAULT ACL; Schema: public; Owner: -
--

ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON SEQUENCES TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON SEQUENCES TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON SEQUENCES TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON SEQUENCES TO service_role;


--
-- Name: DEFAULT PRIVILEGES FOR FUNCTIONS; Type: DEFAULT ACL; Schema: public; Owner: -
--

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON FUNCTIONS TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON FUNCTIONS TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON FUNCTIONS TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON FUNCTIONS TO service_role;


--
-- Name: DEFAULT PRIVILEGES FOR FUNCTIONS; Type: DEFAULT ACL; Schema: public; Owner: -
--

ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON FUNCTIONS TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON FUNCTIONS TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON FUNCTIONS TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON FUNCTIONS TO service_role;


--
-- Name: DEFAULT PRIVILEGES FOR TABLES; Type: DEFAULT ACL; Schema: public; Owner: -
--

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON TABLES TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON TABLES TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON TABLES TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON TABLES TO service_role;


--
-- Name: DEFAULT PRIVILEGES FOR TABLES; Type: DEFAULT ACL; Schema: public; Owner: -
--

ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON TABLES TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON TABLES TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON TABLES TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON TABLES TO service_role;


--
-- PostgreSQL database dump complete
--

\unrestrict Y06RYhEC2WAEvm52lCNX48KEsvJWwWfyKJ0DdroOwGuevH7wN9k7FQ3DY8RhS5e

