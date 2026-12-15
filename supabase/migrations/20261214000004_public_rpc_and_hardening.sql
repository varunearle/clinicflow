-- =============================================================================
-- ClinicFlow: public enquiry RPC, anon-safe rate limiting, sign-up lockdown,
-- and SQL-based staff provisioning.
--
-- Why: the web app no longer needs the Supabase service-role key at runtime.
-- Every privileged step happens inside narrowly scoped SECURITY DEFINER
-- functions that validate their own input and can only do one thing.
-- =============================================================================

create extension if not exists pgcrypto with schema extensions;

-- -----------------------------------------------------------------------------
-- Private schema (not exposed through the Data API) for server-side secrets.
-- -----------------------------------------------------------------------------
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.app_secrets (
  name text primary key,
  value text not null,
  created_at timestamptz not null default now()
);
revoke all on private.app_secrets from public, anon, authenticated;

-- Salt used to hash client identifiers (IPs) before they touch rate_limits.
insert into private.app_secrets (name, value)
values ('rate_limit_salt', encode(extensions.gen_random_bytes(32), 'hex'))
on conflict (name) do nothing;

-- -----------------------------------------------------------------------------
-- rate_limit_hit: fixed-window limiter callable by the public site.
-- Buckets and limits are fixed here, so a caller cannot choose a looser limit.
-- Identifiers are salted and hashed before storage; raw IPs are never kept.
-- -----------------------------------------------------------------------------
create or replace function public.rate_limit_hit(p_bucket text, p_identifier text)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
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

revoke all on function public.rate_limit_hit(text, text) from public;
grant execute on function public.rate_limit_hit(text, text) to anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- submit_appointment: the only way the public can create an appointment.
-- Re-validates everything (the web app validates first for good UX), resolves
-- the clinic from its slug, forces status NEW, and applies its own limits per
-- phone number and per clinic so that calling the API directly cannot be used
-- to flood a clinic.
-- Returns one of: created, duplicate, rate_limited, invalid_service, invalid.
-- -----------------------------------------------------------------------------
create or replace function public.submit_appointment(
  p_clinic_slug text,
  p_patient_name text,
  p_phone text,
  p_email text,
  p_service_id uuid,
  p_preferred_date date,
  p_preferred_time text,
  p_message text,
  p_client_key text
)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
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
$$;

revoke all on function public.submit_appointment(text, text, text, text, uuid, date, text, text, text) from public;
grant execute on function public.submit_appointment(text, text, text, text, uuid, date, text, text, text) to anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- Sign-up lockdown: nobody can create an auth user (public sign-up, invites,
-- or the Admin API) unless the insert happens inside provision_staff_user().
-- This holds even if "Allow new users to sign up" is left on in the dashboard.
-- -----------------------------------------------------------------------------
create or replace function public.block_unprovisioned_signups()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if coalesce(current_setting('clinicflow.provisioning', true), '') <> 'on' then
    raise exception 'Sign-ups are disabled. Staff accounts are created by the clinic administrator.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function public.block_unprovisioned_signups() from public, anon, authenticated;

drop trigger if exists clinicflow_block_signups on auth.users;
create trigger clinicflow_block_signups
  before insert on auth.users
  for each row execute function public.block_unprovisioned_signups();

-- -----------------------------------------------------------------------------
-- provision_staff_user: creates (or re-links) a confirmed email/password user
-- and their clinic membership. Executable by service_role / postgres only.
-- -----------------------------------------------------------------------------
create or replace function public.provision_staff_user(
  p_email text,
  p_password text,
  p_clinic_slug text,
  p_role public.clinic_role default 'STAFF'
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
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
$$;

revoke all on function public.provision_staff_user(text, text, text, public.clinic_role) from public, anon, authenticated;
grant execute on function public.provision_staff_user(text, text, text, public.clinic_role) to service_role;
