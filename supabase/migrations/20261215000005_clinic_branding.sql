-- =============================================================================
-- ClinicFlow: per-clinic brand colour (additive, no data changes).
-- OWNER/ADMIN can change it through the existing clinics_admin_update policy.
-- =============================================================================
alter table public.clinics
  add column if not exists brand_color text
  check (brand_color is null or brand_color ~ '^#[0-9a-fA-F]{6}$');

comment on column public.clinics.brand_color is
  'Accent colour for the public site and buttons, #RRGGBB. Must have at least 4.5:1 contrast with white (checked by the app). Null = ClinicFlow teal.';

grant update (brand_color) on public.clinics to authenticated;
