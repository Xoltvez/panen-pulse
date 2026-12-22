import { DISEASE_GUIDES } from '@/data/diseases';
import {
  DEMO_ADMIN_ID,
  DEMO_ADMIN_NAME,
  DEMO_USER_ID,
  DEMO_USER_NAME,
  isDemoAdminActive,
  listDemoDiagnoses,
  listDemoFarms,
} from '@/services/demoAccountService';
import { supabase } from '@/services/supabase';
import {
  TOMATO_DISEASE_CLASSES,
  type AdminDiagnosisReviewItem,
  type AdminFarmerItem,
  type AdminOverviewStats,
  type AdminReviewStatus,
  type InferenceBackend,
  type ModelMetadata,
  type ModelVersionRecord,
  type SupabaseRecommendation,
  type TomatoDiseaseClass,
  type UserRole,
} from '@/types/domain';

const DEMO_ADMIN_REVIEWS_KEY = 'panenpulse_demo_admin_reviews_v1';
const DEMO_ADMIN_RECS_KEY = 'panenpulse_demo_admin_recs_v1';
const DEMO_ADMIN_MODELS_KEY = 'panenpulse_demo_admin_models_v1';
const DEMO_ADMIN_USERS_KEY = 'panenpulse_demo_admin_users_v1';

export interface AdminDashboardBundle {
  mode: 'live' | 'demo';
  overview: AdminOverviewStats;
  reviews: AdminDiagnosisReviewItem[];
  recommendations: SupabaseRecommendation[];
  modelVersions: ModelVersionRecord[];
  farmers: AdminFarmerItem[];
  schemaNotice: string | null;
  fetchedAt: string;
}

interface RawProfile {
  id: string;
  full_name: string | null;
  default_location: string | null;
  role?: string | null;
  created_at: string;
  updated_at: string;
}

interface RawFarm {
  id: string;
  user_id: string;
  name: string;
  location: string;
}

interface RawDiagnosis {
  id: string;
  user_id: string;
  farm_id: string | null;
  predicted_class: TomatoDiseaseClass;
  confidence: number;
  is_uncertain: boolean;
  model_version: string;
  inference_duration_ms: number | null;
  backend: InferenceBackend | null;
  created_at: string;
}

interface RawReview {
  diagnosis_id: string;
  review_status: AdminReviewStatus;
  verified_class: TomatoDiseaseClass | null;
  reviewer_notes: string | null;
  reviewed_at: string | null;
}

interface RawRecommendation {
  id: string;
  disease_class: TomatoDiseaseClass;
  title: string;
  summary: string;
  prevention_steps: unknown;
  management_steps: unknown;
  reference_source: string;
}

interface RawModelVersion {
  id: string;
  version: string;
  architecture: string;
  input_size: number;
  classes: unknown;
  test_accuracy: number | null;
  macro_f1: number | null;
  model_size_mb: number | null;
  notes: string | null;
  is_active: boolean;
  created_at: string;
}

interface StoredDemoReview {
  reviewStatus: AdminReviewStatus;
  verifiedClass: TomatoDiseaseClass | null;
  reviewerNotes: string | null;
  reviewedAt: string;
}

function readStorageJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStorageJson(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is string => typeof v === 'string');
}

function buildOverviewFromRecords(params: {
  farmers: AdminFarmerItem[];
  farms: Array<{ id: string; location: string }>;
  reviews: AdminDiagnosisReviewItem[];
  diagnosisFarmLocations: Map<string, string>;
}): AdminOverviewStats {
  const { farmers, farms, reviews, diagnosisFarmLocations } = params;

  const diseaseCountMap = new Map<TomatoDiseaseClass, number>();
  TOMATO_DISEASE_CLASSES.forEach((cls) => diseaseCountMap.set(cls, 0));

  let healthyDiagnoses = 0;
  let diseasedDiagnoses = 0;
  let uncertainDiagnoses = 0;
  let pendingReviews = 0;
  let approvedReviews = 0;
  let correctedReviews = 0;
  let rejectedReviews = 0;

  const trendMap = new Map<
    string,
    { date: string; total: number; diseased: number; healthy: number }
  >();
  const locationMap = new Map<
    string,
    { location: string; farms: number; diseasedScans: number }
  >();

  farms.forEach((farm) => {
    const loc = farm.location.trim() || 'Lokasi belum diisi';
    const cur = locationMap.get(loc) ?? {
      location: loc,
      farms: 0,
      diseasedScans: 0,
    };
    cur.farms += 1;
    locationMap.set(loc, cur);
  });

  reviews.forEach((item) => {
    const effectiveClass = item.verifiedClass ?? item.predictedClass;
    diseaseCountMap.set(
      effectiveClass,
      (diseaseCountMap.get(effectiveClass) ?? 0) + 1
    );

    const isHealthy = effectiveClass === 'Healthy';
    if (isHealthy) healthyDiagnoses += 1;
    else diseasedDiagnoses += 1;
    if (item.isUncertain) uncertainDiagnoses += 1;

    if (item.reviewStatus === 'approved') approvedReviews += 1;
    else if (item.reviewStatus === 'corrected') correctedReviews += 1;
    else if (item.reviewStatus === 'rejected') rejectedReviews += 1;
    else pendingReviews += 1;

    const dayKey = item.createdAt.slice(0, 10);
    const dayEntry = trendMap.get(dayKey) ?? {
      date: dayKey,
      total: 0,
      diseased: 0,
      healthy: 0,
    };
    dayEntry.total += 1;
    if (isHealthy) dayEntry.healthy += 1;
    else dayEntry.diseased += 1;
    trendMap.set(dayKey, dayEntry);

    if (!isHealthy) {
      const loc =
        diagnosisFarmLocations.get(item.diagnosisId) ?? 'Tanpa Lokasi Kebun';
      const locEntry = locationMap.get(loc) ?? {
        location: loc,
        farms: 0,
        diseasedScans: 0,
      };
      locEntry.diseasedScans += 1;
      locationMap.set(loc, locEntry);
    }
  });

  const diseaseDistribution = TOMATO_DISEASE_CLASSES.map((cls) => ({
    diseaseClass: cls,
    count: diseaseCountMap.get(cls) ?? 0,
  }));

  const dailyTrend = Array.from(trendMap.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-14);

  const topLocations = Array.from(locationMap.values())
    .sort((a, b) => b.diseasedScans - a.diseasedScans || b.farms - a.farms)
    .slice(0, 6);

  const totalAdmins = farmers.filter((f) => f.role === 'admin').length;

  return {
    totalFarmers: farmers.length,
    totalAdmins,
    totalFarms: farms.length,
    totalDiagnoses: reviews.length,
    healthyDiagnoses,
    diseasedDiagnoses,
    uncertainDiagnoses,
    pendingReviews,
    approvedReviews,
    correctedReviews,
    rejectedReviews,
    diseaseDistribution,
    dailyTrend,
    topLocations,
  };
}

function seedDemoRecommendations(): SupabaseRecommendation[] {
  const existing = readStorageJson<SupabaseRecommendation[] | null>(
    DEMO_ADMIN_RECS_KEY,
    null
  );
  if (existing && existing.length > 0) return existing;

  const seeded: SupabaseRecommendation[] = TOMATO_DISEASE_CLASSES.map((cls) => {
    const guide = DISEASE_GUIDES[cls];
    return {
      id: `demo-rec-${guide.slug}`,
      diseaseClass: cls,
      title: guide.indonesianName,
      summary: guide.shortDescription,
      preventionSteps: [...guide.prevention],
      managementSteps: [...guide.management],
      referenceSource:
        guide.references.map((r) => r.source).join(' & ') ||
        'Balitsa Kementan RI',
    };
  });
  writeStorageJson(DEMO_ADMIN_RECS_KEY, seeded);
  return seeded;
}

async function seedDemoModelVersions(): Promise<ModelVersionRecord[]> {
  const existing = readStorageJson<ModelVersionRecord[] | null>(
    DEMO_ADMIN_MODELS_KEY,
    null
  );
  if (existing && existing.length > 0) return existing;

  let meta: ModelMetadata | null = null;
  try {
    const res = await fetch('/models/model_metadata.json');
    if (res.ok) {
      meta = (await res.json()) as ModelMetadata;
    }
  } catch {
    meta = null;
  }

  const record: ModelVersionRecord = {
    id: 'demo-model-v1',
    version: meta?.modelVersion ?? 'v1.0.0',
    architecture: meta?.architecture ?? 'MobileNetV3Small',
    inputSize: meta?.inputSize?.[0] ?? 224,
    classes: [...TOMATO_DISEASE_CLASSES],
    testAccuracy: meta?.evaluationSummary?.testAccuracy ?? null,
    macroF1: meta?.evaluationSummary?.macroF1 ?? null,
    modelSizeMb: meta?.evaluationSummary?.modelSizeMb ?? null,
    notes:
      meta?.trainedOn
        ? `Dilatih pada ${meta.trainedOn} (eksekusi ONNX on-device WebGPU/WASM).`
        : 'Model ONNX on-device PANENPULSE.',
    isActive: true,
    createdAt: new Date().toISOString(),
  };

  writeStorageJson(DEMO_ADMIN_MODELS_KEY, [record]);
  return [record];
}

function seedDemoUsers(farmCount: number, diagnosisCount: number): AdminFarmerItem[] {
  const stored = readStorageJson<
    Array<{ id: string; fullName: string; defaultLocation: string; role: UserRole; createdAt: string }> | null
  >(DEMO_ADMIN_USERS_KEY, null);

  const now = new Date().toISOString();
  const base =
    stored && stored.length > 0
      ? stored
      : [
          {
            id: DEMO_ADMIN_ID,
            fullName: DEMO_ADMIN_NAME,
            defaultLocation: 'Lembang, Jawa Barat',
            role: 'admin' as UserRole,
            createdAt: now,
          },
          {
            id: DEMO_USER_ID,
            fullName: DEMO_USER_NAME,
            defaultLocation: 'Lembang, Jawa Barat',
            role: 'farmer' as UserRole,
            createdAt: now,
          },
        ];

  if (!stored) {
    writeStorageJson(DEMO_ADMIN_USERS_KEY, base);
  }

  return base.map((u) => ({
    ...u,
    farmCount: u.id === DEMO_USER_ID ? farmCount : 0,
    diagnosisCount: u.id === DEMO_USER_ID ? diagnosisCount : 0,
    updatedAt: now,
  }));
}

export async function fetchAdminDashboardData(): Promise<AdminDashboardBundle> {
  if (isDemoAdminActive()) {
    const demoFarms = listDemoFarms();
    const demoDiagnoses = listDemoDiagnoses(100);
    const reviewMap = readStorageJson<Record<string, StoredDemoReview>>(
      DEMO_ADMIN_REVIEWS_KEY,
      {}
    );
    const farmLocationById = new Map(demoFarms.map((f) => [f.id, f.location]));
    const diagnosisFarmLocations = new Map<string, string>();

    const reviews: AdminDiagnosisReviewItem[] = demoDiagnoses.map((d) => {
      if (d.farmId && farmLocationById.has(d.farmId)) {
        diagnosisFarmLocations.set(d.id, farmLocationById.get(d.farmId)!);
      }
      const saved = reviewMap[d.id];
      return {
        diagnosisId: d.id,
        userId: d.userId,
        farmerName: DEMO_USER_NAME,
        farmName: d.farmName ?? null,
        predictedClass: d.predictedClass,
        confidence: d.confidence,
        isUncertain: d.isUncertain,
        modelVersion: d.modelVersion,
        backend: d.backend ?? null,
        inferenceDurationMs: d.inferenceDurationMs ?? null,
        createdAt: d.createdAt,
        reviewStatus: saved?.reviewStatus ?? 'pending',
        verifiedClass: saved?.verifiedClass ?? null,
        reviewerNotes: saved?.reviewerNotes ?? null,
        reviewedAt: saved?.reviewedAt ?? null,
      };
    });

    const farmers = seedDemoUsers(demoFarms.length, demoDiagnoses.length);
    const recommendations = seedDemoRecommendations();
    const modelVersions = await seedDemoModelVersions();

    const overview = buildOverviewFromRecords({
      farmers,
      farms: demoFarms.map((f) => ({ id: f.id, location: f.location })),
      reviews,
      diagnosisFarmLocations,
    });

    return {
      mode: 'demo',
      overview,
      reviews,
      recommendations,
      modelVersions,
      farmers,
      schemaNotice: null,
      fetchedAt: new Date().toISOString(),
    };
  }

  if (!supabase) {
    throw new Error('Supabase belum dikonfigurasi pada lingkungan ini.');
  }

  let schemaNotice: string | null = null;

  const [profilesRes, farmsRes, diagnosesRes, recsRes, modelsRes, reviewsRes] =
    await Promise.all([
      supabase
        .from('farmer_profiles')
        .select('id, full_name, default_location, role, created_at, updated_at')
        .order('created_at', { ascending: false }),
      supabase.from('farms').select('id, user_id, name, location'),
      supabase
        .from('diagnoses')
        .select(
          'id, user_id, farm_id, predicted_class, confidence, is_uncertain, model_version, inference_duration_ms, backend, created_at'
        )
        .order('created_at', { ascending: false })
        .limit(200),
      supabase
        .from('recommendations')
        .select(
          'id, disease_class, title, summary, prevention_steps, management_steps, reference_source'
        ),
      supabase
        .from('model_versions')
        .select('*')
        .order('is_active', { ascending: false })
        .order('created_at', { ascending: false }),
      supabase
        .from('diagnosis_reviews')
        .select(
          'diagnosis_id, review_status, verified_class, reviewer_notes, reviewed_at'
        ),
    ]);

  let rawProfiles: RawProfile[] = [];
  if (profilesRes.error) {
    // Graceful fallback if `role` column hasn't been added via migration yet
    const fallbackProfiles = await supabase
      .from('farmer_profiles')
      .select('id, full_name, default_location, created_at, updated_at')
      .order('created_at', { ascending: false });
    if (fallbackProfiles.error) {
      throw new Error(fallbackProfiles.error.message);
    }
    rawProfiles = (fallbackProfiles.data ?? []) as RawProfile[];
    schemaNotice =
      'Migrasi SQL admin (supabase/migrations/20261222_admin_dashboard.sql) belum dijalankan di Supabase. Jalankan migrasi tersebut untuk mengaktifkan kolom peran dan tabel kurasi.';
  } else {
    rawProfiles = (profilesRes.data ?? []) as RawProfile[];
  }

  if (farmsRes.error) throw new Error(farmsRes.error.message);
  if (diagnosesRes.error) throw new Error(diagnosesRes.error.message);
  if (recsRes.error) throw new Error(recsRes.error.message);
  if (modelsRes.error) throw new Error(modelsRes.error.message);

  let rawReviews: RawReview[] = [];
  if (reviewsRes.error) {
    schemaNotice =
      schemaNotice ??
      'Tabel diagnosis_reviews belum tersedia di Supabase. Jalankan supabase/migrations/20261222_admin_dashboard.sql agar keputusan kurasi tersimpan permanen.';
  } else {
    rawReviews = (reviewsRes.data ?? []) as RawReview[];
  }

  const rawFarms = (farmsRes.data ?? []) as RawFarm[];
  const rawDiagnoses = (diagnosesRes.data ?? []) as RawDiagnosis[];

  const profileNameMap = new Map<string, string>();
  rawProfiles.forEach((p) => {
    profileNameMap.set(
      p.id,
      p.full_name?.trim() || `Petani ${p.id.slice(0, 6)}`
    );
  });

  const farmById = new Map<string, RawFarm>();
  const farmCountByUser = new Map<string, number>();
  rawFarms.forEach((f) => {
    farmById.set(f.id, f);
    farmCountByUser.set(f.user_id, (farmCountByUser.get(f.user_id) ?? 0) + 1);
  });

  const diagCountByUser = new Map<string, number>();
  rawDiagnoses.forEach((d) => {
    diagCountByUser.set(d.user_id, (diagCountByUser.get(d.user_id) ?? 0) + 1);
  });

  const reviewByDiagnosisId = new Map<string, RawReview>();
  rawReviews.forEach((r) => reviewByDiagnosisId.set(r.diagnosis_id, r));

  const diagnosisFarmLocations = new Map<string, string>();
  const reviews: AdminDiagnosisReviewItem[] = rawDiagnoses.map((d) => {
    const farm = d.farm_id ? farmById.get(d.farm_id) : undefined;
    if (farm?.location) {
      diagnosisFarmLocations.set(d.id, farm.location);
    }
    const rev = reviewByDiagnosisId.get(d.id);
    return {
      diagnosisId: d.id,
      userId: d.user_id,
      farmerName:
        profileNameMap.get(d.user_id) ?? `Petani ${d.user_id.slice(0, 6)}`,
      farmName: farm?.name ?? null,
      predictedClass: d.predicted_class,
      confidence: Number(d.confidence),
      isUncertain: Boolean(d.is_uncertain),
      modelVersion: d.model_version,
      backend: d.backend ?? null,
      inferenceDurationMs: d.inference_duration_ms,
      createdAt: d.created_at,
      reviewStatus: rev?.review_status ?? 'pending',
      verifiedClass: rev?.verified_class ?? null,
      reviewerNotes: rev?.reviewer_notes ?? null,
      reviewedAt: rev?.reviewed_at ?? null,
    };
  });

  const farmers: AdminFarmerItem[] = rawProfiles.map((p) => ({
    id: p.id,
    fullName: p.full_name?.trim() || 'Belum mengisi nama',
    defaultLocation: p.default_location?.trim() || 'Belum diatur',
    role: p.role === 'admin' ? 'admin' : 'farmer',
    farmCount: farmCountByUser.get(p.id) ?? 0,
    diagnosisCount: diagCountByUser.get(p.id) ?? 0,
    createdAt: p.created_at,
    updatedAt: p.updated_at,
  }));

  const recommendations: SupabaseRecommendation[] = (
    (recsRes.data ?? []) as RawRecommendation[]
  ).map((row) => ({
    id: row.id,
    diseaseClass: row.disease_class,
    title: row.title,
    summary: row.summary,
    preventionSteps: toStringArray(row.prevention_steps),
    managementSteps: toStringArray(row.management_steps),
    referenceSource: row.reference_source,
  }));

  const modelVersions: ModelVersionRecord[] = (
    (modelsRes.data ?? []) as RawModelVersion[]
  ).map((row) => ({
    id: row.id,
    version: row.version,
    architecture: row.architecture,
    inputSize: row.input_size,
    classes: Array.isArray(row.classes)
      ? (row.classes as TomatoDiseaseClass[])
      : [...TOMATO_DISEASE_CLASSES],
    testAccuracy:
      row.test_accuracy !== null ? Number(row.test_accuracy) : null,
    macroF1: row.macro_f1 !== null ? Number(row.macro_f1) : null,
    modelSizeMb:
      row.model_size_mb !== null ? Number(row.model_size_mb) : null,
    notes: row.notes,
    isActive: Boolean(row.is_active),
    createdAt: row.created_at,
  }));

  const overview = buildOverviewFromRecords({
    farmers,
    farms: rawFarms.map((f) => ({ id: f.id, location: f.location })),
    reviews,
    diagnosisFarmLocations,
  });

  return {
    mode: 'live',
    overview,
    reviews,
    recommendations,
    modelVersions,
    farmers,
    schemaNotice,
    fetchedAt: new Date().toISOString(),
  };
}

export async function submitDiagnosisReview(input: {
  diagnosisId: string;
  reviewStatus: AdminReviewStatus;
  verifiedClass: TomatoDiseaseClass | null;
  reviewerNotes?: string;
  reviewerId: string;
}): Promise<void> {
  const now = new Date().toISOString();
  const cleanNotes = input.reviewerNotes?.trim() || null;

  if (isDemoAdminActive()) {
    const existing = readStorageJson<Record<string, StoredDemoReview>>(
      DEMO_ADMIN_REVIEWS_KEY,
      {}
    );
    existing[input.diagnosisId] = {
      reviewStatus: input.reviewStatus,
      verifiedClass: input.verifiedClass,
      reviewerNotes: cleanNotes,
      reviewedAt: now,
    };
    writeStorageJson(DEMO_ADMIN_REVIEWS_KEY, existing);
    return;
  }

  if (!supabase) throw new Error('Supabase belum dikonfigurasi.');

  const { error } = await supabase.from('diagnosis_reviews').upsert(
    {
      diagnosis_id: input.diagnosisId,
      review_status: input.reviewStatus,
      verified_class: input.verifiedClass,
      reviewer_notes: cleanNotes,
      reviewed_by: input.reviewerId,
      reviewed_at: now,
    },
    { onConflict: 'diagnosis_id' }
  );

  if (error) {
    throw new Error(
      `Gagal menyimpan kurasi (${error.message}). Pastikan migrasi admin SQL sudah dijalankan.`
    );
  }
}

export async function saveRecommendationEntry(
  input: SupabaseRecommendation
): Promise<SupabaseRecommendation> {
  const cleaned: SupabaseRecommendation = {
    ...input,
    title: input.title.trim(),
    summary: input.summary.trim(),
    preventionSteps: input.preventionSteps
      .map((s) => s.trim())
      .filter(Boolean),
    managementSteps: input.managementSteps
      .map((s) => s.trim())
      .filter(Boolean),
    referenceSource: input.referenceSource.trim(),
  };

  if (isDemoAdminActive()) {
    const list = seedDemoRecommendations();
    const next = list.map((item) =>
      item.diseaseClass === cleaned.diseaseClass ? cleaned : item
    );
    writeStorageJson(DEMO_ADMIN_RECS_KEY, next);
    return cleaned;
  }

  if (!supabase) throw new Error('Supabase belum dikonfigurasi.');

  const { error } = await supabase
    .from('recommendations')
    .update({
      title: cleaned.title,
      summary: cleaned.summary,
      prevention_steps: cleaned.preventionSteps,
      management_steps: cleaned.managementSteps,
      reference_source: cleaned.referenceSource,
    })
    .eq('disease_class', cleaned.diseaseClass);

  if (error) {
    throw new Error(`Gagal memperbarui rekomendasi: ${error.message}`);
  }
  return cleaned;
}

export async function saveModelVersionNotes(input: {
  id: string;
  notes: string;
}): Promise<void> {
  const cleanNotes = input.notes.trim() || null;

  if (isDemoAdminActive()) {
    const list = await seedDemoModelVersions();
    const next = list.map((m) =>
      m.id === input.id ? { ...m, notes: cleanNotes } : m
    );
    writeStorageJson(DEMO_ADMIN_MODELS_KEY, next);
    return;
  }

  if (!supabase) throw new Error('Supabase belum dikonfigurasi.');

  const { error } = await supabase
    .from('model_versions')
    .update({ notes: cleanNotes })
    .eq('id', input.id);

  if (error) {
    throw new Error(`Gagal memperbarui catatan model: ${error.message}`);
  }
}

export async function updateFarmerRole(input: {
  farmerId: string;
  nextRole: UserRole;
  currentUserId: string;
}): Promise<void> {
  if (input.farmerId === input.currentUserId && input.nextRole !== 'admin') {
    throw new Error(
      'Anda tidak dapat menurunkan peran akun admin yang sedang aktif digunakan.'
    );
  }

  if (isDemoAdminActive()) {
    const stored = readStorageJson<
      Array<{
        id: string;
        fullName: string;
        defaultLocation: string;
        role: UserRole;
        createdAt: string;
      }>
    >(DEMO_ADMIN_USERS_KEY, []);
    const next = stored.map((u) =>
      u.id === input.farmerId ? { ...u, role: input.nextRole } : u
    );
    writeStorageJson(DEMO_ADMIN_USERS_KEY, next);
    return;
  }

  if (!supabase) throw new Error('Supabase belum dikonfigurasi.');

  const { error } = await supabase
    .from('farmer_profiles')
    .update({ role: input.nextRole })
    .eq('id', input.farmerId);

  if (error) {
    throw new Error(`Gagal memperbarui peran pengguna: ${error.message}`);
  }
}
