-- ClinicFlow storage buckets and policies
-- Object paths MUST be "<clinic_id>/<filename>". The first folder decides
-- which clinic owns the object; policies check the caller's role for it.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('clinic-media', 'clinic-media', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('clinic-private', 'clinic-private', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Safely extract the clinic id from an object path; returns null for anything
-- that is not "<uuid>/<file>" (blocks path traversal tricks and odd names).
create or replace function public.storage_clinic_id(p_name text)
returns uuid
language plpgsql
immutable
set search_path = ''
as $$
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
$$;
grant execute on function public.storage_clinic_id(text) to anon, authenticated;

-- Public media (logos, doctor photos, gallery): anyone may read via public URL;
-- only OWNER/ADMIN of the owning clinic may write.
create policy clinic_media_admin_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'clinic-media'
    and public.has_clinic_role(public.storage_clinic_id(name), array['OWNER','ADMIN']::public.clinic_role[])
  );
create policy clinic_media_admin_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'clinic-media'
    and public.has_clinic_role(public.storage_clinic_id(name), array['OWNER','ADMIN']::public.clinic_role[])
  )
  with check (
    bucket_id = 'clinic-media'
    and public.has_clinic_role(public.storage_clinic_id(name), array['OWNER','ADMIN']::public.clinic_role[])
  );
create policy clinic_media_admin_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'clinic-media'
    and public.has_clinic_role(public.storage_clinic_id(name), array['OWNER','ADMIN']::public.clinic_role[])
  );
-- Listing objects (select) in the public bucket is limited to clinic members;
-- public reads go through the CDN public URL, which does not need a policy.
create policy clinic_media_member_select on storage.objects
  for select to authenticated
  using (bucket_id = 'clinic-media' and public.is_clinic_member(public.storage_clinic_id(name)));

-- Private administrative files: members of the clinic only.
create policy clinic_private_member_select on storage.objects
  for select to authenticated
  using (bucket_id = 'clinic-private' and public.is_clinic_member(public.storage_clinic_id(name)));
create policy clinic_private_admin_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'clinic-private'
    and public.has_clinic_role(public.storage_clinic_id(name), array['OWNER','ADMIN']::public.clinic_role[])
  );
create policy clinic_private_admin_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'clinic-private'
    and public.has_clinic_role(public.storage_clinic_id(name), array['OWNER','ADMIN']::public.clinic_role[])
  );
