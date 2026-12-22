-- ============================================================================
-- PANENPULSE — Admin Dashboard Migration (Role-Based Access + AI Curation)
-- Idempotent: safe to run on an existing PANENPULSE Supabase project.
-- ============================================================================

-- 1. Private schema for non-exposed SECURITY DEFINER RLS helpers
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- 2. Add `role` column to `farmer_profiles`
alter table public.farmer_profiles
  add column if not exists role text not null default 'farmer'
  check (role in ('farmer', 'admin'));

create index if not exists idx_farmer_profiles_role on public.farmer_profiles (role);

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
      and role = 'admin'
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

revoke execute on function private.is_panenpulse_admin() from public, anon, authenticated, service_role;
revoke execute on function private.get_my_farmer_role() from public, anon, authenticated, service_role;

-- 4. Tighten farmer_profiles update policy so farmers cannot self-promote to admin
drop policy if exists "farmer_profiles_insert_own" on public.farmer_profiles;
create policy "farmer_profiles_insert_own"
  on public.farmer_profiles for insert
  to authenticated
  with check (
    (select auth.uid()) = id
    and role = 'farmer'
  );

drop policy if exists "farmer_profiles_update_own" on public.farmer_profiles;
create policy "farmer_profiles_update_own"
  on public.farmer_profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check (
    (select auth.uid()) = id
    and role = (select private.get_my_farmer_role())
  );

drop policy if exists "farmer_profiles_admin_select_all" on public.farmer_profiles;
create policy "farmer_profiles_admin_select_all"
  on public.farmer_profiles for select
  to authenticated
  using ((select private.is_panenpulse_admin()));

drop policy if exists "farmer_profiles_admin_update_all" on public.farmer_profiles;
create policy "farmer_profiles_admin_update_all"
  on public.farmer_profiles for update
  to authenticated
  using ((select private.is_panenpulse_admin()))
  with check ((select private.is_panenpulse_admin()));

-- 5. Admin read-all policies on farms, diagnoses, diagnosis_images, weather_records
drop policy if exists "farms_admin_select_all" on public.farms;
create policy "farms_admin_select_all"
  on public.farms for select
  to authenticated
  using ((select private.is_panenpulse_admin()));

drop policy if exists "diagnoses_admin_select_all" on public.diagnoses;
create policy "diagnoses_admin_select_all"
  on public.diagnoses for select
  to authenticated
  using ((select private.is_panenpulse_admin()));

drop policy if exists "diagnosis_images_admin_select_all" on public.diagnosis_images;
create policy "diagnosis_images_admin_select_all"
  on public.diagnosis_images for select
  to authenticated
  using ((select private.is_panenpulse_admin()));

drop policy if exists "weather_records_admin_select_all" on public.weather_records;
create policy "weather_records_admin_select_all"
  on public.weather_records for select
  to authenticated
  using ((select private.is_panenpulse_admin()));

-- 6. Admin manage policies on recommendations & model_versions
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
create policy "model_versions_admin_insert"
  on public.model_versions for insert
  to authenticated
  with check ((select private.is_panenpulse_admin()));

drop policy if exists "model_versions_admin_update" on public.model_versions;
create policy "model_versions_admin_update"
  on public.model_versions for update
  to authenticated
  using ((select private.is_panenpulse_admin()))
  with check ((select private.is_panenpulse_admin()));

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

-- Optional: Allow admins to view leaf-images objects during curation
drop policy if exists "leaf_images_admin_select_all" on storage.objects;
create policy "leaf_images_admin_select_all"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'leaf-images'
    and (select private.is_panenpulse_admin())
  );

-- 8. Admin Early Warning Broadcast Alerts (visible to farmers on /dashboard)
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

-- ============================================================================
-- HOW TO PROMOTE YOUR ACCOUNT TO ADMIN (run manually in Supabase SQL Editor):
--   update public.farmer_profiles
--   set role = 'admin'
--   where id = (select id from auth.users where email = 'email-anda@domain.com');
-- ============================================================================
