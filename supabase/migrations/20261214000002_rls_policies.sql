-- ClinicFlow Row Level Security
-- Principle: deny by default. Every table has RLS enabled and explicit grants.
-- Tenant isolation is enforced here in the database, not only in the app.

-- ---------------------------------------------------------------------------
-- Lock down default privileges, then grant only what is needed.
-- ---------------------------------------------------------------------------
revoke all on all tables in schema public from anon, authenticated;
revoke all on all functions in schema public from anon, authenticated, public;

alter table public.clinics enable row level security;
alter table public.clinic_users enable row level security;
alter table public.doctors enable row level security;
alter table public.services enable row level security;
alter table public.appointments enable row level security;
alter table public.testimonials enable row level security;
alter table public.clinic_gallery enable row level security;
alter table public.rate_limits enable row level security;

-- Force RLS even for table owners (defence in depth; service_role still bypasses).
alter table public.clinics force row level security;
alter table public.clinic_users force row level security;
alter table public.doctors force row level security;
alter table public.services force row level security;
alter table public.appointments force row level security;
alter table public.testimonials force row level security;
alter table public.clinic_gallery force row level security;
alter table public.rate_limits force row level security;

-- ---------------------------------------------------------------------------
-- Membership helpers.
-- SECURITY DEFINER so they can read clinic_users without recursive RLS.
-- They only ever answer questions about auth.uid() (the caller), never about
-- an arbitrary user, so they cannot be used to enumerate memberships.
-- ---------------------------------------------------------------------------
create or replace function public.is_clinic_member(p_clinic_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.clinic_users cu
    where cu.clinic_id = p_clinic_id and cu.user_id = auth.uid()
  );
$$;

create or replace function public.has_clinic_role(p_clinic_id uuid, p_roles public.clinic_role[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.clinic_users cu
    where cu.clinic_id = p_clinic_id
      and cu.user_id = auth.uid()
      and cu.role = any(p_roles)
  );
$$;

grant execute on function public.is_clinic_member(uuid) to authenticated;
grant execute on function public.has_clinic_role(uuid, public.clinic_role[]) to authenticated;

-- ---------------------------------------------------------------------------
-- Public clinic content: readable by everyone (anon + authenticated).
-- Writes: OWNER / ADMIN of that clinic only.
-- ---------------------------------------------------------------------------
grant select on public.clinics, public.doctors, public.services, public.testimonials, public.clinic_gallery
  to anon, authenticated;

-- clinics
create policy clinics_public_read on public.clinics
  for select to anon, authenticated using (true);
grant update (name, tagline, logo_url, hero_image_url, description, mission, care_approach, facilities,
              phone, email, whatsapp_number, whatsapp_message, address, city, state, postal_code,
              country, maps_url, maps_embed_url, opening_hours)
  on public.clinics to authenticated;
create policy clinics_admin_update on public.clinics
  for update to authenticated
  using (public.has_clinic_role(id, array['OWNER','ADMIN']::public.clinic_role[]))
  with check (public.has_clinic_role(id, array['OWNER','ADMIN']::public.clinic_role[]));

-- doctors
create policy doctors_public_read on public.doctors
  for select to anon, authenticated
  using (is_active or public.is_clinic_member(clinic_id));
grant insert, update, delete on public.doctors to authenticated;
create policy doctors_admin_insert on public.doctors
  for insert to authenticated
  with check (public.has_clinic_role(clinic_id, array['OWNER','ADMIN']::public.clinic_role[]));
create policy doctors_admin_update on public.doctors
  for update to authenticated
  using (public.has_clinic_role(clinic_id, array['OWNER','ADMIN']::public.clinic_role[]))
  with check (public.has_clinic_role(clinic_id, array['OWNER','ADMIN']::public.clinic_role[]));
create policy doctors_admin_delete on public.doctors
  for delete to authenticated
  using (public.has_clinic_role(clinic_id, array['OWNER','ADMIN']::public.clinic_role[]));

-- services
create policy services_public_read on public.services
  for select to anon, authenticated
  using (is_active or public.is_clinic_member(clinic_id));
grant insert, update, delete on public.services to authenticated;
create policy services_admin_insert on public.services
  for insert to authenticated
  with check (public.has_clinic_role(clinic_id, array['OWNER','ADMIN']::public.clinic_role[]));
create policy services_admin_update on public.services
  for update to authenticated
  using (public.has_clinic_role(clinic_id, array['OWNER','ADMIN']::public.clinic_role[]))
  with check (public.has_clinic_role(clinic_id, array['OWNER','ADMIN']::public.clinic_role[]));
create policy services_admin_delete on public.services
  for delete to authenticated
  using (public.has_clinic_role(clinic_id, array['OWNER','ADMIN']::public.clinic_role[]));

-- testimonials: public sees approved only
create policy testimonials_public_read on public.testimonials
  for select to anon, authenticated
  using (is_approved or public.is_clinic_member(clinic_id));
grant insert, update, delete on public.testimonials to authenticated;
create policy testimonials_admin_insert on public.testimonials
  for insert to authenticated
  with check (public.has_clinic_role(clinic_id, array['OWNER','ADMIN']::public.clinic_role[]));
create policy testimonials_admin_update on public.testimonials
  for update to authenticated
  using (public.has_clinic_role(clinic_id, array['OWNER','ADMIN']::public.clinic_role[]))
  with check (public.has_clinic_role(clinic_id, array['OWNER','ADMIN']::public.clinic_role[]));
create policy testimonials_admin_delete on public.testimonials
  for delete to authenticated
  using (public.has_clinic_role(clinic_id, array['OWNER','ADMIN']::public.clinic_role[]));

-- gallery
create policy gallery_public_read on public.clinic_gallery
  for select to anon, authenticated using (true);
grant insert, update, delete on public.clinic_gallery to authenticated;
create policy gallery_admin_insert on public.clinic_gallery
  for insert to authenticated
  with check (public.has_clinic_role(clinic_id, array['OWNER','ADMIN']::public.clinic_role[]));
create policy gallery_admin_update on public.clinic_gallery
  for update to authenticated
  using (public.has_clinic_role(clinic_id, array['OWNER','ADMIN']::public.clinic_role[]))
  with check (public.has_clinic_role(clinic_id, array['OWNER','ADMIN']::public.clinic_role[]));
create policy gallery_admin_delete on public.clinic_gallery
  for delete to authenticated
  using (public.has_clinic_role(clinic_id, array['OWNER','ADMIN']::public.clinic_role[]));

-- ---------------------------------------------------------------------------
-- clinic_users: a user sees their own memberships; OWNERs see their clinic's
-- team. No INSERT/UPDATE/DELETE grant for anon/authenticated at all, so roles
-- can only be provisioned server-side (service role / SQL). This prevents
-- self-registration and role escalation.
-- ---------------------------------------------------------------------------
grant select on public.clinic_users to authenticated;
create policy clinic_users_read on public.clinic_users
  for select to authenticated
  using (
    user_id = auth.uid()
    or public.has_clinic_role(clinic_id, array['OWNER']::public.clinic_role[])
  );

-- ---------------------------------------------------------------------------
-- appointments: NEVER readable by anon. No INSERT grant for anon either:
-- public enquiries are inserted by the server-side endpoint after validation,
-- rate limiting and spam checks.
-- Members of the clinic (OWNER/ADMIN/STAFF) can read and update status/notes.
-- Only OWNER/ADMIN can delete.
-- Column-level grants stop mass assignment (e.g. moving a record to another
-- clinic or rewriting patient details).
-- ---------------------------------------------------------------------------
grant select on public.appointments to authenticated;
grant update (status, admin_notes) on public.appointments to authenticated;
grant delete on public.appointments to authenticated;

create policy appointments_member_read on public.appointments
  for select to authenticated
  using (public.is_clinic_member(clinic_id));
create policy appointments_member_update on public.appointments
  for update to authenticated
  using (public.is_clinic_member(clinic_id))
  with check (public.is_clinic_member(clinic_id));
create policy appointments_admin_delete on public.appointments
  for delete to authenticated
  using (public.has_clinic_role(clinic_id, array['OWNER','ADMIN']::public.clinic_role[]));

-- ---------------------------------------------------------------------------
-- rate_limits: no access for anon/authenticated. Only the server (service role)
-- uses it, via the function below.
-- ---------------------------------------------------------------------------
create or replace function public.check_rate_limit(p_key text, p_limit int, p_window_seconds int)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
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
revoke all on function public.check_rate_limit(text, int, int) from public, anon, authenticated;
grant execute on function public.check_rate_limit(text, int, int) to service_role;

-- ---------------------------------------------------------------------------
-- Dashboard statistics: aggregated counts only, scoped to the caller's
-- membership (SECURITY INVOKER so RLS applies).
-- ---------------------------------------------------------------------------
create or replace function public.appointment_stats(p_clinic_id uuid)
returns table (status public.appointment_status, total bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select a.status, count(*) from public.appointments a
  where a.clinic_id = p_clinic_id
  group by a.status;
$$;
grant execute on function public.appointment_stats(uuid) to authenticated;
