-- ============================================================================
-- PANENPULSE — 3-Role Portal + Regional Dinas Pertanian Scoping Migration
-- Roles:
--   1. farmer      -> Portal Petani (/dashboard, /farms, /diagnosis, ...)
--   2. admin       -> Portal Dinas / Badan Pertanian & PPL (/admin/*, scoped by assigned_region)
--   3. super_admin -> Portal Super Admin (/super-admin/*, global governance)
-- Idempotent: safe to run on an existing PANENPULSE Supabase project.
-- ============================================================================

-- 1. Private schema for non-exposed SECURITY DEFINER RLS helpers
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- 2. Upgrade `farmer_profiles` with 3-tier `role` + `assigned_region`
alter table public.farmer_profiles
  add column if not exists role text not null default 'farmer';

alter table public.farmer_profiles
  add column if not exists assigned_region text;

alter table public.farmer_profiles
  drop constraint if exists farmer_profiles_role_check;

alter table public.farmer_profiles
  add constraint farmer_profiles_role_check
  check (role in ('farmer', 'admin', 'super_admin'));

create index if not exists idx_farmer_profiles_role on public.farmer_profiles (role);
create index if not exists idx_farmer_profiles_assigned_region on public.farmer_profiles (assigned_region);

-- 3. SECURITY DEFINER helper functions (non-recursive RLS checks)
create or replace function private.is_panenpulse_admin()
returns boolean
language sql
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.farmer_profiles
    where id = (select auth.uid())
      and role in ('admin', 'super_admin')
  );
$$;

create or replace function private.is_panenpulse_super_admin()
returns boolean
language sql
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.farmer_profiles
    where id = (select auth.uid())
      and role = 'super_admin'
  );
$$;

create or replace function private.get_my_farmer_role()
returns text
language sql
security definer
set search_path = ''
as $$
  select coalesce(
    (
      select role
      from public.farmer_profiles
      where id = (select auth.uid())
    ),
    'farmer'
  );
$$;

create or replace function private.get_my_assigned_region()
returns text
language sql
security definer
set search_path = ''
as $$
  select (
    select assigned_region
    from public.farmer_profiles
    where id = (select auth.uid())
  );
$$;

create or replace function private.matches_my_region(target_location text)
returns boolean
language sql
security definer
set search_path = ''
as $$
  with my_profile as (
    select role, assigned_region
    from public.farmer_profiles
    where id = (select auth.uid())
    limit 1
  ),
  scope as (
    select
      role,
      lower(
        trim(
          regexp_replace(
            split_part(coalesce(assigned_region, ''), ',', 1),
            '^(kabupaten|kab\.?|kota|kecamatan|kec\.?)\s+',
            '',
            'i'
          )
        )
      ) as region_key
    from my_profile
  )
  select exists (
    select 1
    from scope
    where role = 'super_admin'
      or (
        role = 'admin'
        and (
          region_key = ''
          or region_key = 'semua wilayah'
          or position(region_key in lower(coalesce(target_location, ''))) > 0
        )
      )
  );
$$;

revoke execute on function private.is_panenpulse_admin() from public, anon, authenticated, service_role;
revoke execute on function private.is_panenpulse_super_admin() from public, anon, authenticated, service_role;
revoke execute on function private.get_my_farmer_role() from public, anon, authenticated, service_role;
revoke execute on function private.get_my_assigned_region() from public, anon, authenticated, service_role;
revoke execute on function private.matches_my_region(text) from public, anon, authenticated, service_role;

-- 4. farmer_profiles RLS: farmers cannot self-promote or edit assigned_region
drop policy if exists "farmer_profiles_insert_own" on public.farmer_profiles;
create policy "farmer_profiles_insert_own"
  on public.farmer_profiles for insert
  to authenticated
  with check (
    (select auth.uid()) = id
    and role = 'farmer'
    and assigned_region is null
  );

drop policy if exists "farmer_profiles_update_own" on public.farmer_profiles;
create policy "farmer_profiles_update_own"
  on public.farmer_profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check (
    (select auth.uid()) = id
    and role = (select private.get_my_farmer_role())
    and assigned_region is not distinct from (select private.get_my_assigned_region())
  );

drop policy if exists "farmer_profiles_admin_select_all" on public.farmer_profiles;
create policy "farmer_profiles_admin_select_all"
  on public.farmer_profiles for select
  to authenticated
  using (
    (select private.is_panenpulse_super_admin())
    or (
      (select private.is_panenpulse_admin())
      and (select private.matches_my_region(default_location))
    )
  );

drop policy if exists "farmer_profiles_admin_update_all" on public.farmer_profiles;
drop policy if exists "farmer_profiles_super_admin_update_all" on public.farmer_profiles;
create policy "farmer_profiles_super_admin_update_all"
  on public.farmer_profiles for update
  to authenticated
  using ((select private.is_panenpulse_super_admin()))
  with check ((select private.is_panenpulse_super_admin()));

-- 5. Region-scoped Dinas/PPL read policies on farms, diagnoses, images, weather
drop policy if exists "farms_admin_select_all" on public.farms;
create policy "farms_admin_select_all"
  on public.farms for select
  to authenticated
  using ((select private.matches_my_region(location)));

drop policy if exists "diagnoses_admin_select_all" on public.diagnoses;
create policy "diagnoses_admin_select_all"
  on public.diagnoses for select
  to authenticated
  using (
    (select private.is_panenpulse_super_admin())
    or (
      (select private.is_panenpulse_admin())
      and (
        exists (
          select 1 from public.farms f
          where f.id = diagnoses.farm_id
            and (select private.matches_my_region(f.location))
        )
        or (
          diagnoses.farm_id is null
          and exists (
            select 1 from public.farmer_profiles fp
            where fp.id = diagnoses.user_id
              and (select private.matches_my_region(fp.default_location))
          )
        )
      )
    )
  );

drop policy if exists "diagnosis_images_admin_select_all" on public.diagnosis_images;
create policy "diagnosis_images_admin_select_all"
  on public.diagnosis_images for select
  to authenticated
  using ((select private.is_panenpulse_admin()));

drop policy if exists "weather_records_admin_select_all" on public.weather_records;
create policy "weather_records_admin_select_all"
  on public.weather_records for select
  to authenticated
  using ((select private.matches_my_region(location_name)));

-- 6. Disease catalog managed by Dinas/PPL; AI Model registry managed by Super Admin
drop policy if exists "recommendations_admin_insert" on public.recommendations;
create policy "recommendations_admin_insert"
  on public.recommendations for insert
  to authenticated
  with check ((select private.is_panenpulse_admin()));

drop policy if exists "recommendations_admin_update" on public.recommendations;
create policy "recommendations_admin_update"
  on public.recommendations for update
  to authenticated
  using ((select private.is_panenpulse_admin()))
  with check ((select private.is_panenpulse_admin()));

drop policy if exists "model_versions_admin_insert" on public.model_versions;
drop policy if exists "model_versions_super_admin_insert" on public.model_versions;
create policy "model_versions_super_admin_insert"
  on public.model_versions for insert
  to authenticated
  with check ((select private.is_panenpulse_super_admin()));

drop policy if exists "model_versions_admin_update" on public.model_versions;
drop policy if exists "model_versions_super_admin_update" on public.model_versions;
create policy "model_versions_super_admin_update"
  on public.model_versions for update
  to authenticated
  using ((select private.is_panenpulse_super_admin()))
  with check ((select private.is_panenpulse_super_admin()));

-- 7. Human-in-the-Loop Curation Table: diagnosis_reviews
create table if not exists public.diagnosis_reviews (
  id uuid primary key default gen_random_uuid(),
  diagnosis_id uuid not null unique references public.diagnoses (id) on delete cascade,
  review_status text not null default 'pending' check (
    review_status in ('pending', 'approved', 'corrected', 'rejected')
  ),
  verified_class text check (
    verified_class is null or verified_class in (
      'Healthy',
      'Early Blight',
      'Late Blight',
      'Bacterial Spot',
      'Leaf Mold',
      'Target Spot'
    )
  ),
  reviewer_notes text,
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz not null default timezone('utc', now()),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_diagnosis_reviews_status on public.diagnosis_reviews (review_status);
create index if not exists idx_diagnosis_reviews_reviewed_by on public.diagnosis_reviews (reviewed_by);

alter table public.diagnosis_reviews enable row level security;

drop policy if exists "diagnosis_reviews_admin_select" on public.diagnosis_reviews;
create policy "diagnosis_reviews_admin_select"
  on public.diagnosis_reviews for select
  to authenticated
  using ((select private.is_panenpulse_admin()));

drop policy if exists "diagnosis_reviews_admin_insert" on public.diagnosis_reviews;
create policy "diagnosis_reviews_admin_insert"
  on public.diagnosis_reviews for insert
  to authenticated
  with check ((select private.is_panenpulse_admin()));

drop policy if exists "diagnosis_reviews_admin_update" on public.diagnosis_reviews;
create policy "diagnosis_reviews_admin_update"
  on public.diagnosis_reviews for update
  to authenticated
  using ((select private.is_panenpulse_admin()))
  with check ((select private.is_panenpulse_admin()));

drop policy if exists "diagnosis_reviews_admin_delete" on public.diagnosis_reviews;
create policy "diagnosis_reviews_admin_delete"
  on public.diagnosis_reviews for delete
  to authenticated
  using ((select private.is_panenpulse_admin()));

drop trigger if exists set_diagnosis_reviews_updated_at on public.diagnosis_reviews;
create trigger set_diagnosis_reviews_updated_at
  before update on public.diagnosis_reviews
  for each row execute function public.panenpulse_set_updated_at();

-- Storage read policy for curation
drop policy if exists "leaf_images_admin_select_all" on storage.objects;
create policy "leaf_images_admin_select_all"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'leaf-images'
    and (select private.is_panenpulse_admin())
  );

-- 8. Early Warning Broadcast Alerts (Dinas/PPL -> Farmer Dashboard)
create table if not exists public.admin_broadcasts (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 1 and 140),
  message text not null check (char_length(trim(message)) between 1 and 800),
  severity text not null default 'warning' check (
    severity in ('info', 'warning', 'danger')
  ),
  target_region text not null default 'Semua Wilayah',
  is_active boolean not null default true,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_admin_broadcasts_active on public.admin_broadcasts (is_active, created_at desc);

alter table public.admin_broadcasts enable row level security;

drop policy if exists "admin_broadcasts_read_active" on public.admin_broadcasts;
create policy "admin_broadcasts_read_active"
  on public.admin_broadcasts for select
  to anon, authenticated
  using (is_active = true or (select private.is_panenpulse_admin()));

drop policy if exists "admin_broadcasts_admin_insert" on public.admin_broadcasts;
create policy "admin_broadcasts_admin_insert"
  on public.admin_broadcasts for insert
  to authenticated
  with check ((select private.is_panenpulse_admin()));

drop policy if exists "admin_broadcasts_admin_update" on public.admin_broadcasts;
create policy "admin_broadcasts_admin_update"
  on public.admin_broadcasts for update
  to authenticated
  using ((select private.is_panenpulse_admin()))
  with check ((select private.is_panenpulse_admin()));

drop policy if exists "admin_broadcasts_admin_delete" on public.admin_broadcasts;
create policy "admin_broadcasts_admin_delete"
  on public.admin_broadcasts for delete
  to authenticated
  using ((select private.is_panenpulse_admin()));

drop trigger if exists set_admin_broadcasts_updated_at on public.admin_broadcasts;
create trigger set_admin_broadcasts_updated_at
  before update on public.admin_broadcasts
  for each row execute function public.panenpulse_set_updated_at();

-- 9. Super Admin Audit Trail Table: admin_audit_logs
create table if not exists public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users (id) on delete set null,
  actor_name text not null,
  actor_role text not null check (actor_role in ('farmer', 'admin', 'super_admin')),
  category text not null check (
    category in ('role', 'model', 'curation', 'disease', 'broadcast')
  ),
  action text not null,
  target_label text not null,
  details text,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_admin_audit_logs_created on public.admin_audit_logs (created_at desc);
create index if not exists idx_admin_audit_logs_category on public.admin_audit_logs (category);

alter table public.admin_audit_logs enable row level security;

drop policy if exists "admin_audit_logs_super_admin_select" on public.admin_audit_logs;
create policy "admin_audit_logs_super_admin_select"
  on public.admin_audit_logs for select
  to authenticated
  using ((select private.is_panenpulse_super_admin()));

drop policy if exists "admin_audit_logs_admin_insert" on public.admin_audit_logs;
create policy "admin_audit_logs_admin_insert"
  on public.admin_audit_logs for insert
  to authenticated
  with check ((select private.is_panenpulse_admin()));

-- 10. Super Admin Managed Regional Agricultural Agencies (Pre-authorized Dinas/PPL)
create table if not exists public.agricultural_agencies (
  id uuid primary key default gen_random_uuid(),
  agency_name text not null check (char_length(trim(agency_name)) between 2 and 160),
  official_email text not null unique check (position('@' in official_email) > 1),
  region text not null check (char_length(trim(region)) between 2 and 120),
  is_active boolean not null default true,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_agricultural_agencies_email on public.agricultural_agencies (lower(official_email));
create index if not exists idx_agricultural_agencies_region on public.agricultural_agencies (region);

alter table public.agricultural_agencies enable row level security;

drop policy if exists "agricultural_agencies_super_admin_all" on public.agricultural_agencies;
create policy "agricultural_agencies_super_admin_all"
  on public.agricultural_agencies for all
  to authenticated
  using ((select private.is_panenpulse_super_admin()))
  with check ((select private.is_panenpulse_super_admin()));

drop trigger if exists set_agricultural_agencies_updated_at on public.agricultural_agencies;
create trigger set_agricultural_agencies_updated_at
  before update on public.agricultural_agencies
  for each row execute function public.panenpulse_set_updated_at();

-- Safe RPC: called when an authenticated user initializes their profile.
-- If their verified auth email matches an active `agricultural_agencies` entry,
-- automatically promotes their profile to `admin` with that exact `region`.
create or replace function public.claim_agricultural_agency_role()
returns table(assigned_role text, assigned_region text, agency_name text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_email text;
  v_agency record;
begin
  if v_uid is null then
    return;
  end if;

  select u.email into v_email
  from auth.users u
  where u.id = v_uid;

  if v_email is null then
    return;
  end if;

  select a.agency_name, a.region into v_agency
  from public.agricultural_agencies a
  where lower(a.official_email) = lower(v_email)
    and a.is_active = true
  limit 1;

  if found then
    insert into public.farmer_profiles (id, full_name, default_location, role, assigned_region)
    values (v_uid, v_agency.agency_name, v_agency.region, 'admin', v_agency.region)
    on conflict (id) do update
      set role = case
            when public.farmer_profiles.role = 'super_admin' then 'super_admin'
            else 'admin'
          end,
          assigned_region = case
            when public.farmer_profiles.role = 'super_admin' then public.farmer_profiles.assigned_region
            else v_agency.region
          end,
          full_name = coalesce(nullif(public.farmer_profiles.full_name, ''), v_agency.agency_name),
          default_location = v_agency.region;

    return query select 'admin'::text, v_agency.region::text, v_agency.agency_name::text;
  end if;
end;
$$;

grant execute on function public.claim_agricultural_agency_role() to authenticated;
