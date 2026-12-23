-- ============================================================================
-- PANENPULSE — Supabase PostgreSQL Schema & Row Level Security (RLS)
-- Conflict-safe: uses `farmer_profiles` so shared projects with an existing
-- `profiles` table are never modified or disrupted.
-- ============================================================================

create extension if not exists "pgcrypto";

-- Helper trigger function with fixed search_path (security advisor compliant)
create or replace function public.panenpulse_set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = pg_catalog.timezone('utc', pg_catalog.now());
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 1. FARMER_PROFILES
-- ----------------------------------------------------------------------------
create table if not exists public.farmer_profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  default_location text not null default 'Lembang, Jawa Barat',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

alter table public.farmer_profiles enable row level security;

drop policy if exists "farmer_profiles_select_own" on public.farmer_profiles;
create policy "farmer_profiles_select_own"
  on public.farmer_profiles for select
  to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "farmer_profiles_insert_own" on public.farmer_profiles;
create policy "farmer_profiles_insert_own"
  on public.farmer_profiles for insert
  to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "farmer_profiles_update_own" on public.farmer_profiles;
create policy "farmer_profiles_update_own"
  on public.farmer_profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop trigger if exists set_farmer_profiles_updated_at on public.farmer_profiles;
create trigger set_farmer_profiles_updated_at
  before update on public.farmer_profiles
  for each row execute function public.panenpulse_set_updated_at();

-- ----------------------------------------------------------------------------
-- 2. FARMS
-- ----------------------------------------------------------------------------
create table if not exists public.farms (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 120),
  location text not null check (char_length(trim(location)) between 1 and 160),
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_farms_user_id on public.farms (user_id);

alter table public.farms enable row level security;

drop policy if exists "farms_select_own" on public.farms;
create policy "farms_select_own"
  on public.farms for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "farms_insert_own" on public.farms;
create policy "farms_insert_own"
  on public.farms for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "farms_update_own" on public.farms;
create policy "farms_update_own"
  on public.farms for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "farms_delete_own" on public.farms;
create policy "farms_delete_own"
  on public.farms for delete
  to authenticated
  using ((select auth.uid()) = user_id);

drop trigger if exists set_farms_updated_at on public.farms;
create trigger set_farms_updated_at
  before update on public.farms
  for each row execute function public.panenpulse_set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. MODEL_VERSIONS (Public read-only model registry)
-- ----------------------------------------------------------------------------
create table if not exists public.model_versions (
  id uuid primary key default gen_random_uuid(),
  version text not null unique,
  architecture text not null default 'MobileNetV3Small',
  input_size integer not null default 224,
  classes jsonb not null default '["Healthy","Early Blight","Late Blight","Bacterial Spot","Leaf Mold","Target Spot"]'::jsonb,
  test_accuracy numeric(5,4),
  macro_f1 numeric(5,4),
  model_size_mb numeric(6,2),
  notes text,
  is_active boolean not null default false,
  created_at timestamptz not null default timezone('utc', now())
);

alter table public.model_versions enable row level security;

drop policy if exists "model_versions_public_read" on public.model_versions;
create policy "model_versions_public_read"
  on public.model_versions for select
  to anon, authenticated
  using (true);

-- ----------------------------------------------------------------------------
-- 4. DIAGNOSES
-- ----------------------------------------------------------------------------
create table if not exists public.diagnoses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  farm_id uuid references public.farms (id) on delete set null,
  model_version_id uuid references public.model_versions (id) on delete set null,
  model_version text not null,
  predicted_class text not null check (
    predicted_class in (
      'Healthy',
      'Early Blight',
      'Late Blight',
      'Bacterial Spot',
      'Leaf Mold',
      'Target Spot'
    )
  ),
  confidence numeric(5,4) not null check (confidence >= 0 and confidence <= 1),
  is_uncertain boolean not null default false,
  probabilities_json jsonb not null default '[]'::jsonb,
  inference_duration_ms integer,
  backend text check (backend in ('webgpu', 'wasm')),
  notes text,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_diagnoses_user_created on public.diagnoses (user_id, created_at desc);
create index if not exists idx_diagnoses_farm_id on public.diagnoses (farm_id);
create index if not exists idx_diagnoses_model_version_id on public.diagnoses (model_version_id);
create index if not exists idx_diagnoses_class on public.diagnoses (predicted_class);

alter table public.diagnoses enable row level security;

drop policy if exists "diagnoses_select_own" on public.diagnoses;
create policy "diagnoses_select_own"
  on public.diagnoses for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "diagnoses_insert_own" on public.diagnoses;
create policy "diagnoses_insert_own"
  on public.diagnoses for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and (
      farm_id is null
      or exists (
        select 1 from public.farms f
        where f.id = farm_id and f.user_id = (select auth.uid())
      )
    )
  );

drop policy if exists "diagnoses_delete_own" on public.diagnoses;
create policy "diagnoses_delete_own"
  on public.diagnoses for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 5. DIAGNOSIS_IMAGES
-- ----------------------------------------------------------------------------
create table if not exists public.diagnosis_images (
  id uuid primary key default gen_random_uuid(),
  diagnosis_id uuid not null references public.diagnoses (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  storage_path text not null,
  file_name text,
  mime_type text check (mime_type in ('image/jpeg', 'image/png', 'image/webp')),
  file_size_bytes integer check (file_size_bytes > 0 and file_size_bytes <= 10485760),
  width integer,
  height integer,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_diagnosis_images_diagnosis_id on public.diagnosis_images (diagnosis_id);
create index if not exists idx_diagnosis_images_user_id on public.diagnosis_images (user_id);

alter table public.diagnosis_images enable row level security;

drop policy if exists "diagnosis_images_select_own" on public.diagnosis_images;
create policy "diagnosis_images_select_own"
  on public.diagnosis_images for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "diagnosis_images_insert_own" on public.diagnosis_images;
create policy "diagnosis_images_insert_own"
  on public.diagnosis_images for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.diagnoses d
      where d.id = diagnosis_id and d.user_id = (select auth.uid())
    )
  );

drop policy if exists "diagnosis_images_delete_own" on public.diagnosis_images;
create policy "diagnosis_images_delete_own"
  on public.diagnosis_images for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 6. WEATHER_RECORDS
-- ----------------------------------------------------------------------------
create table if not exists public.weather_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  farm_id uuid references public.farms (id) on delete set null,
  location_name text not null,
  latitude numeric(8,5) not null,
  longitude numeric(8,5) not null,
  temperature_c numeric(5,2) not null,
  relative_humidity numeric(5,2) not null,
  precipitation_mm numeric(6,2) not null default 0,
  wind_speed_kmh numeric(6,2) not null default 0,
  condition_label text not null,
  source text not null,
  data_type text not null default 'current_observation',
  observed_at timestamptz not null,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_weather_records_user_created on public.weather_records (user_id, created_at desc);
create index if not exists idx_weather_records_farm_id on public.weather_records (farm_id);

alter table public.weather_records enable row level security;

drop policy if exists "weather_records_select_own" on public.weather_records;
create policy "weather_records_select_own"
  on public.weather_records for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "weather_records_insert_own" on public.weather_records;
create policy "weather_records_insert_own"
  on public.weather_records for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "weather_records_delete_own" on public.weather_records;
create policy "weather_records_delete_own"
  on public.weather_records for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 7. RECOMMENDATIONS (Public read-only agricultural reference)
-- ----------------------------------------------------------------------------
create table if not exists public.recommendations (
  id uuid primary key default gen_random_uuid(),
  disease_class text not null unique check (
    disease_class in (
      'Healthy',
      'Early Blight',
      'Late Blight',
      'Bacterial Spot',
      'Leaf Mold',
      'Target Spot'
    )
  ),
  title text not null,
  summary text not null,
  prevention_steps jsonb not null default '[]'::jsonb,
  management_steps jsonb not null default '[]'::jsonb,
  reference_source text not null,
  created_at timestamptz not null default timezone('utc', now())
);

alter table public.recommendations enable row level security;

drop policy if exists "recommendations_public_read" on public.recommendations;
create policy "recommendations_public_read"
  on public.recommendations for select
  to anon, authenticated
  using (true);

-- ----------------------------------------------------------------------------
-- 8. PRIVATE STORAGE BUCKET FOR LEAF IMAGES
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'leaf-images',
  'leaf-images',
  false,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = false,
    file_size_limit = 10485760,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "leaf_images_select_own" on storage.objects;
create policy "leaf_images_select_own"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'leaf-images'
    and (select auth.uid())::text = (storage.foldername(name))[1]
  );

drop policy if exists "leaf_images_insert_own" on storage.objects;
create policy "leaf_images_insert_own"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'leaf-images'
    and (select auth.uid())::text = (storage.foldername(name))[1]
  );

drop policy if exists "leaf_images_update_own" on storage.objects;
create policy "leaf_images_update_own"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'leaf-images'
    and (select auth.uid())::text = (storage.foldername(name))[1]
  )
  with check (
    bucket_id = 'leaf-images'
    and (select auth.uid())::text = (storage.foldername(name))[1]
  );

drop policy if exists "leaf_images_delete_own" on storage.objects;
create policy "leaf_images_delete_own"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'leaf-images'
    and (select auth.uid())::text = (storage.foldername(name))[1]
  );

-- ----------------------------------------------------------------------------
-- 9. SEED CREDIBLE RECOMMENDATIONS (6 TARGET CLASSES)
-- ----------------------------------------------------------------------------
insert into public.recommendations (disease_class, title, summary, prevention_steps, management_steps, reference_source)
values
  (
    'Healthy',
    'Daun Tomat Sehat',
    'Daun tampak hijau merata tanpa bercak nekrotik, lesi basah, atau lapisan spora jamur.',
    '["Pertahankan jarak tanam yang cukup untuk sirkulasi udara.","Siram pada pangkal batang di pagi hari agar daun tidak basah terlalu lama.","Lakukan pemantauan rutin setiap 2-3 hari."]'::jsonb,
    '["Tidak diperlukan tindakan pengendalian penyakit.","Lanjutkan pemupukan berimbang dan sanitasi gulma di sekitar bedengan."]'::jsonb,
    'Balai Penelitian Tanaman Sayuran (Balitsa), Kementan RI'
  ),
  (
    'Early Blight',
    'Bercak Kering (Alternaria solani)',
    'Penyakit jamur yang umumnya menyerang daun tua dengan pola bercak bercincin konsentris.',
    '["Gunakan mulsa plastik atau jerami untuk mengurangi percikan spora dari tanah.","Lakukan rotasi tanaman non-Solanaceae minimal 2-3 musim.","Pangkas daun bawah yang menyentuh tanah."]'::jsonb,
    '["Petik dan musnahkan daun yang terinfeksi berat di luar area kebun.","Hindari penyiraman dari atas tajuk (overhead irrigation).","Konsultasikan penggunaan fungisida berlabel resmi dengan penyuluh pertanian."]'::jsonb,
    'Cornell University Vegetable MD Online & UC IPM'
  ),
  (
    'Late Blight',
    'Hawar Daun (Phytophthora infestans)',
    'Penyakit oomycete agresif yang merusak daun dan buah pada kondisi sejuk dan lembap.',
    '["Gunakan varietas toleran jika tersedia dan bibit bebas penyakit.","Pastikan drainase bedengan lancar dan jarak tanam tidak terlalu rapat.","Pantau prakiraan cuaca lembap untuk kewaspadaan dini."]'::jsonb,
    '["Segera isolasi dan buang bagian tanaman bergejala agar tidak menular.","Jangan mengomposkan sisa tanaman yang terkena hawar daun.","Segera hubungi penyuluh pertanian setempat untuk pengendalian tepat sasaran."]'::jsonb,
    'Cornell University Vegetable MD Online & Balitsa Kementan RI'
  ),
  (
    'Bacterial Spot',
    'Bercak Bakteri (Xanthomonas spp.)',
    'Infeksi bakteri yang menyebabkan bercak kecil berair pada daun.',
    '["Gunakan benih bersertifikat dan bebas patogen.","Hindari menyentuh atau memangkas tanaman saat dedaunan basah.","Bersihkan peralatan pangkas antar blok tanaman."]'::jsonb,
    '["Singkirkan tanaman muda yang terinfeksi parah sejak awal.","Kurangi irigasi percik dan perbaiki aliran udara antar baris.","Konsultasikan penggunaan bakterisida berbahan dasar tembaga sesuai anjuran PPL."]'::jsonb,
    'UC IPM (University of California)'
  ),
  (
    'Leaf Mold',
    'Jamur Daun (Passalora fulva)',
    'Penyakit jamur yang muncul pada lingkungan sangat lembap atau greenhouse dengan ventilasi kurang.',
    '["Tingkatkan ventilasi greenhouse atau lakukan perompesan daun tua secara teratur.","Jaga kelembapan ruang tanam dan hindari penyiraman sore hari."]'::jsonb,
    '["Buang daun terinfeksi ke dalam kantong tertutup agar spora tidak beterbangan.","Atur ulang jarak dan sirkulasi udara di sekitar tanaman."]'::jsonb,
    'University of Minnesota Extension'
  ),
  (
    'Target Spot',
    'Bercak Target (Corynespora cassiicola)',
    'Penyakit jamur dengan bercak cokelat dan lingkaran konsentris halus pada kanopi tengah-bawah.',
    '["Lakukan sanitasi sisa tanaman pascapanen dan rotasi tanaman.","Jaga jarak tanam dan pangkas tunas air berlebih untuk memperbaiki aliran udara."]'::jsonb,
    '["Buang daun bergejala berat dan perbaiki drainase.","Konsultasikan pemilihan fungisida yang sesuai dengan penyuluh pertanian."]'::jsonb,
    'UF/IFAS Extension, University of Florida'
  )
on conflict (disease_class) do update
set title = excluded.title,
    summary = excluded.summary,
    prevention_steps = excluded.prevention_steps,
    management_steps = excluded.management_steps,
    reference_source = excluded.reference_source;

-- ----------------------------------------------------------------------------
-- 10. SEED MEASURED MODEL VERSION METADATA (MobileNetV3Small v1.0.0)
-- ----------------------------------------------------------------------------
insert into public.model_versions (
  version,
  architecture,
  input_size,
  classes,
  test_accuracy,
  macro_f1,
  model_size_mb,
  notes,
  is_active
)
values (
  'v1.0.0',
  'MobileNetV3Small',
  224,
  '["Healthy","Early Blight","Late Blight","Bacterial Spot","Leaf Mold","Target Spot"]'::jsonb,
  0.9852,
  0.9851,
  5.82,
  'Trained on Project-AgML/tomato_leaf_disease (600 images/class, stratified 70/15/15 split, evaluated on 540 held-out test images).',
  true
)
on conflict (version) do update
set architecture = excluded.architecture,
    input_size = excluded.input_size,
    classes = excluded.classes,
    test_accuracy = excluded.test_accuracy,
    macro_f1 = excluded.macro_f1,
    model_size_mb = excluded.model_size_mb,
    notes = excluded.notes,
    is_active = excluded.is_active;

-- ----------------------------------------------------------------------------
-- 11. ADMIN ROLE-BASED ACCESS & HUMAN-IN-THE-LOOP CURATION
-- ----------------------------------------------------------------------------
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

alter table public.farmer_profiles
  add column if not exists role text not null default 'farmer';

alter table public.farmer_profiles
  drop constraint if exists farmer_profiles_role_check;

alter table public.farmer_profiles
  add constraint farmer_profiles_role_check
  check (role in ('farmer', 'admin', 'super_admin'));

create index if not exists idx_farmer_profiles_role on public.farmer_profiles (role);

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

revoke execute on function private.is_panenpulse_admin() from public, anon, authenticated, service_role;
revoke execute on function private.is_panenpulse_super_admin() from public, anon, authenticated, service_role;
revoke execute on function private.get_my_farmer_role() from public, anon, authenticated, service_role;

drop policy if exists "farmer_profiles_insert_own" on public.farmer_profiles;
create policy "farmer_profiles_insert_own"
  on public.farmer_profiles for insert
  to authenticated
  with check ((select auth.uid()) = id and role = 'farmer');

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
drop policy if exists "farmer_profiles_super_admin_update_all" on public.farmer_profiles;
create policy "farmer_profiles_super_admin_update_all"
  on public.farmer_profiles for update
  to authenticated
  using ((select private.is_panenpulse_super_admin()))
  with check ((select private.is_panenpulse_super_admin()));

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

drop policy if exists "leaf_images_admin_select_all" on storage.objects;
create policy "leaf_images_admin_select_all"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'leaf-images'
    and (select private.is_panenpulse_admin())
  );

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
