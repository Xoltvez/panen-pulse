import { DISEASE_GUIDES } from '@/data/diseases';
import {
  ALL_REGIONS_LABEL,
  matchesRegionScope,
} from '@/data/regions';
import { downloadCsv, formatIndonesianDate } from '@/lib/utils';
import { recordAuditLog } from '@/services/superAdminService';
import {
  DEMO_ADMIN_ID,
  DEMO_ADMIN_NAME,
  DEMO_USER_ID,
  DEMO_USER_NAME,
  getDemoAdminRegion,
  isDemoAdminActive,
  isDemoModeActive,
  listDemoDiagnoses,
  listDemoFarms,
  listDemoWeatherRecords,
} from '@/services/demoAccountService';
import { supabase } from '@/services/supabase';
import {
  TOMATO_DISEASE_CLASSES,
  type AdminBroadcastAlert,
  type AdminBroadcastSeverity,
  type AdminDiagnosisReviewItem,
  type AdminFarmDirectoryItem,
  type AdminFarmerItem,
  type AdminOverviewStats,
  type AdminReviewStatus,
  type InferenceBackend,
  type SupabaseRecommendation,
  type TomatoDiseaseClass,
  type UserRole,
} from '@/types/domain';

const DEMO_ADMIN_REVIEWS_KEY = 'panenpulse_demo_admin_reviews_v1';
const DEMO_ADMIN_RECS_KEY = 'panenpulse_demo_admin_recs_v1';
const DEMO_ADMIN_BROADCASTS_KEY = 'panenpulse_demo_admin_broadcasts_v1';
const ADMIN_DATA_CHANGED_EVENT = 'panenpulse:admin-data-changed';

export interface AdminDashboardBundle {
  mode: 'live' | 'demo';
  regionScope: string;
  overview: AdminOverviewStats;
  farms: AdminFarmDirectoryItem[];
  reviews: AdminDiagnosisReviewItem[];
  broadcasts: AdminBroadcastAlert[];
  recommendations: SupabaseRecommendation[];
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
  notes?: string | null;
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

interface RawWeather {
  farm_id: string | null;
  temperature_c: number;
  relative_humidity: number;
  observed_at: string;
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

interface RawBroadcast {
  id: string;
  title: string;
  message: string;
  severity: AdminBroadcastSeverity;
  target_region: string;
  is_active: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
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
    window.dispatchEvent(new CustomEvent(ADMIN_DATA_CHANGED_EVENT));
  } catch {
    // Ignore storage quota errors
  }
}

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is string => typeof v === 'string');
}

function generateLocalId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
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

function buildFarmDirectory(params: {
  rawFarms: RawFarm[];
  ownerNameByUserId: Map<string, string>;
  diagnoses: Array<{
    farmId: string | null;
    effectiveClass: TomatoDiseaseClass;
  }>;
  latestWeatherByFarmId: Map<
    string,
    { temperatureC: number; relativeHumidity: number; observedAt: string }
  >;
}): AdminFarmDirectoryItem[] {
  const { rawFarms, ownerNameByUserId, diagnoses, latestWeatherByFarmId } =
    params;

  return rawFarms
    .map((farm) => {
      const farmScans = diagnoses.filter((d) => d.farmId === farm.id);
      const totalScans = farmScans.length;
      const healthyScans = farmScans.filter(
        (d) => d.effectiveClass === 'Healthy'
      ).length;
      const diseasedScans = totalScans - healthyScans;

      const diseaseCounts = new Map<
        Exclude<TomatoDiseaseClass, 'Healthy'>,
        number
      >();
      let hasLateBlight = false;
      farmScans.forEach((d) => {
        if (d.effectiveClass !== 'Healthy') {
          if (d.effectiveClass === 'Late Blight') hasLateBlight = true;
          diseaseCounts.set(
            d.effectiveClass,
            (diseaseCounts.get(d.effectiveClass) ?? 0) + 1
          );
        }
      });

      let dominantDisease: Exclude<TomatoDiseaseClass, 'Healthy'> | null = null;
      let maxDiseaseCount = 0;
      diseaseCounts.forEach((cnt, cls) => {
        if (cnt > maxDiseaseCount) {
          maxDiseaseCount = cnt;
          dominantDisease = cls;
        }
      });

      const weather = latestWeatherByFarmId.get(farm.id) ?? null;

      let riskLevel: AdminFarmDirectoryItem['riskLevel'] = 'belum_dipindai';
      if (
        hasLateBlight ||
        (totalScans > 0 && diseasedScans / totalScans >= 0.4)
      ) {
        riskLevel = 'kritis';
      } else if (
        diseasedScans > 0 ||
        (weather !== null && weather.relativeHumidity >= 85)
      ) {
        riskLevel = 'waspada';
      } else if (totalScans > 0) {
        riskLevel = 'sehat';
      }

      return {
        id: farm.id,
        name: farm.name,
        location: farm.location,
        ownerName:
          ownerNameByUserId.get(farm.user_id) ??
          `Petani ${farm.user_id.slice(0, 6)}`,
        notes: farm.notes ?? null,
        totalScans,
        healthyScans,
        diseasedScans,
        dominantDisease,
        latestTemperatureC: weather?.temperatureC ?? null,
        latestHumidity: weather?.relativeHumidity ?? null,
        latestWeatherAt: weather?.observedAt ?? null,
        riskLevel,
      };
    })
    .sort((a, b) => {
      const rank: Record<AdminFarmDirectoryItem['riskLevel'], number> = {
        kritis: 0,
        waspada: 1,
        sehat: 2,
        belum_dipindai: 3,
      };
      return (
        rank[a.riskLevel] - rank[b.riskLevel] ||
        b.diseasedScans - a.diseasedScans
      );
    });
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

function readDemoBroadcasts(): AdminBroadcastAlert[] {
  return readStorageJson<AdminBroadcastAlert[]>(DEMO_ADMIN_BROADCASTS_KEY, []);
}

export async function listActiveBroadcastAlerts(): Promise<
  AdminBroadcastAlert[]
> {
  if (isDemoModeActive()) {
    return readDemoBroadcasts().filter((b) => b.isActive);
  }
  if (!supabase) return [];

  const { data, error } = await supabase
    .from('admin_broadcasts')
    .select(
      'id, title, message, severity, target_region, is_active, created_by, created_at, updated_at'
    )
    .eq('is_active', true)
    .order('created_at', { ascending: false })
    .limit(5);

  if (error || !data) return [];

  return (data as RawBroadcast[]).map((row) => ({
    id: row.id,
    title: row.title,
    message: row.message,
    severity: row.severity,
    targetRegion: row.target_region,
    isActive: Boolean(row.is_active),
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}

export async function fetchAdminDashboardData(
  assignedRegion?: string | null
): Promise<AdminDashboardBundle> {
  const effectiveRegion =
    assignedRegion?.trim() ||
    (isDemoAdminActive() ? getDemoAdminRegion() : ALL_REGIONS_LABEL);

  if (isDemoAdminActive()) {
    const allDemoFarms = listDemoFarms();
    const scopedFarms = allDemoFarms.filter((f) =>
      matchesRegionScope(f.location, effectiveRegion)
    );
    const scopedFarmIds = new Set(scopedFarms.map((f) => f.id));

    const allDemoDiagnoses = listDemoDiagnoses(100);
    const demoDiagnoses = allDemoDiagnoses.filter((d) => {
      if (d.farmId) return scopedFarmIds.has(d.farmId);
      return matchesRegionScope('Lembang, Jawa Barat', effectiveRegion);
    });
    const demoWeather = listDemoWeatherRecords(50).filter(
      (w) =>
        (w.farmId && scopedFarmIds.has(w.farmId)) ||
        matchesRegionScope(w.locationName, effectiveRegion)
    );
    const reviewMap = readStorageJson<Record<string, StoredDemoReview>>(
      DEMO_ADMIN_REVIEWS_KEY,
      {}
    );
    const farmLocationById = new Map(scopedFarms.map((f) => [f.id, f.location]));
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

    const latestWeatherByFarmId = new Map<
      string,
      { temperatureC: number; relativeHumidity: number; observedAt: string }
    >();
    demoWeather.forEach((w) => {
      if (w.farmId && !latestWeatherByFarmId.has(w.farmId)) {
        latestWeatherByFarmId.set(w.farmId, {
          temperatureC: w.temperatureC,
          relativeHumidity: w.relativeHumidity,
          observedAt: w.observedAt,
        });
      }
    });

    const now = new Date().toISOString();
    const farmers: AdminFarmerItem[] = [
      {
        id: DEMO_ADMIN_ID,
        fullName: DEMO_ADMIN_NAME,
        defaultLocation: effectiveRegion,
        role: 'admin' as UserRole,
        assignedRegion: effectiveRegion,
        farmCount: 0,
        diagnosisCount: 0,
        createdAt: now,
        updatedAt: now,
      },
      ...(matchesRegionScope('Lembang, Jawa Barat', effectiveRegion)
        ? [
            {
              id: DEMO_USER_ID,
              fullName: DEMO_USER_NAME,
              defaultLocation: 'Lembang, Jawa Barat',
              role: 'farmer' as UserRole,
              farmCount: scopedFarms.length,
              diagnosisCount: demoDiagnoses.length,
              createdAt: now,
              updatedAt: now,
            },
          ]
        : []),
    ];

    const ownerNameByUserId = new Map<string, string>([
      [DEMO_USER_ID, DEMO_USER_NAME],
      [DEMO_ADMIN_ID, DEMO_ADMIN_NAME],
    ]);

    const farmDirectory = buildFarmDirectory({
      rawFarms: scopedFarms.map((f) => ({
        id: f.id,
        user_id: f.userId,
        name: f.name,
        location: f.location,
        notes: f.notes ?? null,
      })),
      ownerNameByUserId,
      diagnoses: demoDiagnoses.map((d) => ({
        farmId: d.farmId ?? null,
        effectiveClass: reviewMap[d.id]?.verifiedClass ?? d.predictedClass,
      })),
      latestWeatherByFarmId,
    });

    const recommendations = seedDemoRecommendations();
    const broadcasts = readDemoBroadcasts().filter(
      (b) =>
        b.targetRegion.toLowerCase() === ALL_REGIONS_LABEL.toLowerCase() ||
        matchesRegionScope(b.targetRegion, effectiveRegion)
    );

    const overview = buildOverviewFromRecords({
      farmers,
      farms: scopedFarms.map((f) => ({ id: f.id, location: f.location })),
      reviews,
      diagnosisFarmLocations,
    });

    return {
      mode: 'demo',
      regionScope: effectiveRegion,
      overview,
      farms: farmDirectory,
      reviews,
      broadcasts,
      recommendations,
      schemaNotice: null,
      fetchedAt: new Date().toISOString(),
    };
  }

  if (!supabase) {
    throw new Error('Supabase belum dikonfigurasi pada lingkungan ini.');
  }

  let schemaNotice: string | null = null;

  const [
    profilesRes,
    farmsRes,
    diagnosesRes,
    recsRes,
    reviewsRes,
    weatherRes,
    broadcastsRes,
  ] = await Promise.all([
    supabase
      .from('farmer_profiles')
      .select('id, full_name, default_location, role, created_at, updated_at')
      .order('created_at', { ascending: false }),
    supabase.from('farms').select('id, user_id, name, location, notes'),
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
      .from('diagnosis_reviews')
      .select(
        'diagnosis_id, review_status, verified_class, reviewer_notes, reviewed_at'
      ),
    supabase
      .from('weather_records')
      .select('farm_id, temperature_c, relative_humidity, observed_at')
      .order('observed_at', { ascending: false })
      .limit(200),
    supabase
      .from('admin_broadcasts')
      .select(
        'id, title, message, severity, target_region, is_active, created_by, created_at, updated_at'
      )
      .order('created_at', { ascending: false }),
  ]);

  let rawProfiles: RawProfile[] = [];
  if (profilesRes.error) {
    const fallbackProfiles = await supabase
      .from('farmer_profiles')
      .select('id, full_name, default_location, created_at, updated_at')
      .order('created_at', { ascending: false });
    if (fallbackProfiles.error) {
      throw new Error(fallbackProfiles.error.message);
    }
    rawProfiles = (fallbackProfiles.data ?? []) as RawProfile[];
    schemaNotice =
      'Migrasi SQL admin (supabase/migrations/20261222_admin_dashboard.sql) belum dijalankan di Supabase.';
  } else {
    rawProfiles = (profilesRes.data ?? []) as RawProfile[];
  }

  if (farmsRes.error) throw new Error(farmsRes.error.message);
  if (diagnosesRes.error) throw new Error(diagnosesRes.error.message);
  if (recsRes.error) throw new Error(recsRes.error.message);

  let rawReviews: RawReview[] = [];
  if (reviewsRes.error) {
    schemaNotice =
      schemaNotice ??
      'Tabel diagnosis_reviews belum tersedia di Supabase. Jalankan supabase/migrations/20261222_admin_dashboard.sql.';
  } else {
    rawReviews = (reviewsRes.data ?? []) as RawReview[];
  }

  let broadcasts: AdminBroadcastAlert[] = [];
  if (broadcastsRes.error) {
    schemaNotice =
      schemaNotice ??
      'Tabel admin_broadcasts belum tersedia di Supabase. Jalankan supabase/migrations/20261222_admin_dashboard.sql untuk mengaktifkan Peringatan Dini.';
  } else {
    broadcasts = ((broadcastsRes.data ?? []) as RawBroadcast[]).map((row) => ({
      id: row.id,
      title: row.title,
      message: row.message,
      severity: row.severity,
      targetRegion: row.target_region,
      isActive: Boolean(row.is_active),
      createdBy: row.created_by,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));
  }

  const allRawFarms = (farmsRes.data ?? []) as RawFarm[];
  const rawFarms = allRawFarms.filter((f) =>
    matchesRegionScope(f.location, effectiveRegion)
  );
  const scopedFarmIdSet = new Set(rawFarms.map((f) => f.id));

  const profileLocationMap = new Map<string, string>();
  rawProfiles.forEach((p) => {
    profileLocationMap.set(p.id, p.default_location?.trim() ?? '');
  });

  const allRawDiagnoses = (diagnosesRes.data ?? []) as RawDiagnosis[];
  const rawDiagnoses = allRawDiagnoses.filter((d) => {
    if (d.farm_id) return scopedFarmIdSet.has(d.farm_id);
    return matchesRegionScope(
      profileLocationMap.get(d.user_id) ?? '',
      effectiveRegion
    );
  });
  const rawWeather = (
    weatherRes.error ? [] : (weatherRes.data ?? [])
  ) as RawWeather[];

  broadcasts = broadcasts.filter(
    (b) =>
      b.targetRegion.toLowerCase() === ALL_REGIONS_LABEL.toLowerCase() ||
      matchesRegionScope(b.targetRegion, effectiveRegion)
  );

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

  const latestWeatherByFarmId = new Map<
    string,
    { temperatureC: number; relativeHumidity: number; observedAt: string }
  >();
  rawWeather.forEach((w) => {
    if (w.farm_id && !latestWeatherByFarmId.has(w.farm_id)) {
      latestWeatherByFarmId.set(w.farm_id, {
        temperatureC: Number(w.temperature_c),
        relativeHumidity: Number(w.relative_humidity),
        observedAt: w.observed_at,
      });
    }
  });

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

  const farmDirectory = buildFarmDirectory({
    rawFarms,
    ownerNameByUserId: profileNameMap,
    diagnoses: rawDiagnoses.map((d) => ({
      farmId: d.farm_id,
      effectiveClass:
        reviewByDiagnosisId.get(d.id)?.verified_class ?? d.predicted_class,
    })),
    latestWeatherByFarmId,
  });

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

  const overview = buildOverviewFromRecords({
    farmers,
    farms: rawFarms.map((f) => ({ id: f.id, location: f.location })),
    reviews,
    diagnosisFarmLocations,
  });

  return {
    mode: 'live',
    regionScope: effectiveRegion,
    overview,
    farms: farmDirectory,
    reviews,
    broadcasts,
    recommendations,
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
  } else {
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

  await recordAuditLog({
    actorId: input.reviewerId,
    actorName: isDemoAdminActive() ? DEMO_ADMIN_NAME : 'Dinas / PPL',
    actorRole: 'admin',
    category: 'curation',
    action: `Kurasi Scan (${input.reviewStatus})`,
    targetLabel: input.verifiedClass ?? input.diagnosisId.slice(0, 8),
    details: cleanNotes,
  });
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
  } else {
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
  }

  await recordAuditLog({
    actorId: isDemoAdminActive() ? DEMO_ADMIN_ID : null,
    actorName: isDemoAdminActive() ? DEMO_ADMIN_NAME : 'Dinas / PPL',
    actorRole: 'admin',
    category: 'disease',
    action: 'Perbarui Katalog Penyakit',
    targetLabel: cleaned.diseaseClass,
    details: cleaned.title,
  });
  return cleaned;
}

export async function createBroadcastAlert(input: {
  title: string;
  message: string;
  severity: AdminBroadcastSeverity;
  targetRegion: string;
  createdBy: string;
}): Promise<AdminBroadcastAlert> {
  const now = new Date().toISOString();
  const title = input.title.trim();
  const message = input.message.trim();
  const targetRegion = input.targetRegion.trim() || 'Semua Wilayah';

  if (!title || !message) {
    throw new Error('Judul dan isi pesan peringatan wajib diisi.');
  }

  if (isDemoAdminActive()) {
    const created: AdminBroadcastAlert = {
      id: generateLocalId('demo-alert'),
      title,
      message,
      severity: input.severity,
      targetRegion,
      isActive: true,
      createdBy: input.createdBy,
      createdAt: now,
      updatedAt: now,
    };
    const next = [created, ...readDemoBroadcasts()];
    writeStorageJson(DEMO_ADMIN_BROADCASTS_KEY, next);
    await recordAuditLog({
      actorId: input.createdBy,
      actorName: DEMO_ADMIN_NAME,
      actorRole: 'admin',
      category: 'broadcast',
      action: 'Terbitkan Peringatan Dini',
      targetLabel: `${title} (${targetRegion})`,
      details: `Urgensi: ${input.severity}`,
    });
    return created;
  }

  if (!supabase) throw new Error('Supabase belum dikonfigurasi.');

  const { data, error } = await supabase
    .from('admin_broadcasts')
    .insert({
      title,
      message,
      severity: input.severity,
      target_region: targetRegion,
      is_active: true,
      created_by: input.createdBy,
    })
    .select(
      'id, title, message, severity, target_region, is_active, created_by, created_at, updated_at'
    )
    .single();

  if (error || !data) {
    throw new Error(
      `Gagal menerbitkan peringatan (${error?.message ?? 'unknown'}). Pastikan migrasi SQL admin sudah dijalankan.`
    );
  }

  const row = data as RawBroadcast;
  await recordAuditLog({
    actorId: input.createdBy,
    actorName: 'Dinas / PPL',
    actorRole: 'admin',
    category: 'broadcast',
    action: 'Terbitkan Peringatan Dini',
    targetLabel: `${row.title} (${row.target_region})`,
    details: `Urgensi: ${row.severity}`,
  });
  return {
    id: row.id,
    title: row.title,
    message: row.message,
    severity: row.severity,
    targetRegion: row.target_region,
    isActive: Boolean(row.is_active),
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function toggleBroadcastAlert(
  id: string,
  isActive: boolean
): Promise<void> {
  if (isDemoAdminActive()) {
    const next = readDemoBroadcasts().map((b) =>
      b.id === id
        ? { ...b, isActive, updatedAt: new Date().toISOString() }
        : b
    );
    writeStorageJson(DEMO_ADMIN_BROADCASTS_KEY, next);
    return;
  }

  if (!supabase) throw new Error('Supabase belum dikonfigurasi.');

  const { error } = await supabase
    .from('admin_broadcasts')
    .update({ is_active: isActive })
    .eq('id', id);

  if (error) {
    throw new Error(`Gagal mengubah status peringatan: ${error.message}`);
  }
}

export async function deleteBroadcastAlert(id: string): Promise<void> {
  if (isDemoAdminActive()) {
    const next = readDemoBroadcasts().filter((b) => b.id !== id);
    writeStorageJson(DEMO_ADMIN_BROADCASTS_KEY, next);
    return;
  }

  if (!supabase) throw new Error('Supabase belum dikonfigurasi.');

  const { error } = await supabase
    .from('admin_broadcasts')
    .delete()
    .eq('id', id);

  if (error) {
    throw new Error(`Gagal menghapus peringatan: ${error.message}`);
  }
}

// ============================================================================
// Auto Real-Time Subscriptions (Supabase Realtime + Cross-Tab Demo Sync)
// ============================================================================
export function subscribeAdminRealtime(onChange: () => void): () => void {
  let timer: number | null = null;
  const triggerDebounced = () => {
    if (typeof window === 'undefined') return;
    if (timer !== null) window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      timer = null;
      onChange();
    }, 400);
  };

  const onStorage = (e: StorageEvent) => {
    if (!e.key || e.key.startsWith('panenpulse_demo_')) {
      triggerDebounced();
    }
  };
  const onCustom = () => triggerDebounced();

  if (typeof window !== 'undefined') {
    window.addEventListener('storage', onStorage);
    window.addEventListener(ADMIN_DATA_CHANGED_EVENT, onCustom);
  }

  const client = !isDemoModeActive() ? supabase : null;
  const channel = client
    ? client
        .channel('panenpulse-admin-realtime')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'diagnoses' },
          triggerDebounced
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'farms' },
          triggerDebounced
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'diagnosis_reviews' },
          triggerDebounced
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'weather_records' },
          triggerDebounced
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'admin_broadcasts' },
          triggerDebounced
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'recommendations' },
          triggerDebounced
        )
        .subscribe()
    : null;

  return () => {
    if (typeof window !== 'undefined') {
      if (timer !== null) window.clearTimeout(timer);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener(ADMIN_DATA_CHANGED_EVENT, onCustom);
    }
    if (client && channel) {
      void client.removeChannel(channel);
    }
  };
}

export function subscribeBroadcastRealtime(onChange: () => void): () => void {
  const onStorage = (e: StorageEvent) => {
    if (!e.key || e.key === DEMO_ADMIN_BROADCASTS_KEY) {
      onChange();
    }
  };
  const onCustom = () => onChange();

  if (typeof window !== 'undefined') {
    window.addEventListener('storage', onStorage);
    window.addEventListener(ADMIN_DATA_CHANGED_EVENT, onCustom);
  }

  const client = !isDemoModeActive() ? supabase : null;
  const channel = client
    ? client
        .channel('panenpulse-broadcasts-live')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'admin_broadcasts' },
          () => onChange()
        )
        .subscribe()
    : null;

  return () => {
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener(ADMIN_DATA_CHANGED_EVENT, onCustom);
    }
    if (client && channel) {
      void client.removeChannel(channel);
    }
  };
}

// ============================================================================
// Exports (Curated Dataset CSV/JSON, Farms CSV, Printable A4 Report PDF)
// ============================================================================
export function exportCuratedDatasetCsv(
  reviews: AdminDiagnosisReviewItem[]
): number {
  const curated = reviews.filter(
    (r) => r.reviewStatus === 'approved' || r.reviewStatus === 'corrected'
  );
  const stamp = new Date().toISOString().slice(0, 10);
  downloadCsv(
    `panenpulse-dataset-terkurasi-${stamp}.csv`,
    [
      'diagnosis_id',
      'predicted_class',
      'verified_class',
      'confidence',
      'review_status',
      'model_version',
      'backend',
      'reviewer_notes',
      'scanned_at',
      'reviewed_at',
    ],
    curated.map((item) => [
      item.diagnosisId,
      item.predictedClass,
      item.verifiedClass ?? item.predictedClass,
      item.confidence.toFixed(4),
      item.reviewStatus,
      item.modelVersion,
      item.backend ?? '',
      item.reviewerNotes ?? '',
      item.createdAt,
      item.reviewedAt ?? '',
    ])
  );
  return curated.length;
}

export function exportCuratedDatasetJson(
  reviews: AdminDiagnosisReviewItem[]
): number {
  const curated = reviews.filter(
    (r) => r.reviewStatus === 'approved' || r.reviewStatus === 'corrected'
  );
  const payload = {
    exportedAt: new Date().toISOString(),
    schema: 'panenpulse-hitl-curated-v1',
    sampleCount: curated.length,
    samples: curated.map((item) => ({
      diagnosisId: item.diagnosisId,
      predictedClass: item.predictedClass,
      verifiedClass: item.verifiedClass ?? item.predictedClass,
      confidence: Number(item.confidence.toFixed(4)),
      reviewStatus: item.reviewStatus,
      modelVersion: item.modelVersion,
      reviewerNotes: item.reviewerNotes,
      scannedAt: item.createdAt,
      reviewedAt: item.reviewedAt,
    })),
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `panenpulse-dataset-terkurasi-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return curated.length;
}

export function exportFarmsDirectoryCsv(
  farms: AdminFarmDirectoryItem[]
): number {
  const stamp = new Date().toISOString().slice(0, 10);
  downloadCsv(
    `panenpulse-rekap-kebun-${stamp}.csv`,
    [
      'Nama Kebun',
      'Pemilik',
      'Lokasi',
      'Status Risiko',
      'Total Scan',
      'Sehat',
      'Bergejala',
      'Penyakit Dominan',
      'Suhu Terakhir (C)',
      'Kelembapan Terakhir (%)',
    ],
    farms.map((f) => [
      f.name,
      f.ownerName,
      f.location,
      f.riskLevel,
      f.totalScans,
      f.healthyScans,
      f.diseasedScans,
      f.dominantDisease ?? '-',
      f.latestTemperatureC !== null ? f.latestTemperatureC.toFixed(1) : '-',
      f.latestHumidity !== null ? Math.round(f.latestHumidity) : '-',
    ])
  );
  return farms.length;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function printAdminMonitoringReportPdf(
  bundle: AdminDashboardBundle
): void {
  if (typeof window === 'undefined') return;
  const popup = window.open('', '_blank', 'width=960,height=720');
  if (!popup) return;

  const diseaseRows = bundle.overview.diseaseDistribution
    .map(
      (d) =>
        `<tr><td>${escapeHtml(DISEASE_GUIDES[d.diseaseClass].indonesianName)}</td><td>${escapeHtml(d.diseaseClass)}</td><td style="text-align:right;font-weight:700">${d.count}</td></tr>`
    )
    .join('');

  const farmRows =
    bundle.farms.length > 0
      ? bundle.farms
          .map(
            (f) =>
              `<tr><td>${escapeHtml(f.name)}</td><td>${escapeHtml(f.ownerName)}</td><td>${escapeHtml(f.location)}</td><td>${escapeHtml(f.riskLevel.toUpperCase())}</td><td style="text-align:right">${f.totalScans} (${f.diseasedScans} gejala)</td></tr>`
          )
          .join('')
      : '<tr><td colspan="5" style="text-align:center;color:#666">Belum ada kebun terdaftar.</td></tr>';

  const html = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Laporan Monitoring Global PANENPULSE</title>
  <style>
    @page { size: A4; margin: 16mm; }
    body { font-family: "Segoe UI", system-ui, sans-serif; color: #18231D; font-size: 10pt; line-height: 1.5; margin: 0; }
    .head { border-bottom: 2px solid #174C38; padding-bottom: 10px; margin-bottom: 16px; display: flex; justify-content: space-between; align-items: flex-end; }
    h1 { margin: 0; font-size: 16pt; color: #174C38; }
    .sub { font-size: 9pt; color: #5E6D64; margin-top: 2px; }
    .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 18px; }
    .kpi { border: 1px solid #DCE5DF; border-radius: 8px; padding: 10px; background: #F6F8F5; }
    .kpi-lbl { font-size: 8pt; color: #5E6D64; }
    .kpi-val { font-size: 16pt; font-weight: 800; color: #174C38; margin-top: 2px; }
    h2 { font-size: 11pt; color: #174C38; margin: 16px 0 8px 0; }
    table { width: 100%; border-collapse: collapse; font-size: 9pt; }
    th { background: #174C38; color: #fff; text-align: left; padding: 6px 8px; }
    td { border-bottom: 1px solid #E5EAE6; padding: 6px 8px; }
    .foot { margin-top: 20px; font-size: 8pt; color: #6B7B72; border-top: 1px solid #DCE5DF; padding-top: 8px; }
  </style>
</head>
<body>
  <div class="head">
    <div>
      <h1>PANENPULSE · Laporan Monitoring Wilayah (${escapeHtml(bundle.regionScope)})</h1>
      <div class="sub">Rekap Kesehatan Kebun, Distribusi Penyakit Daun &amp; Status Kurasi AI</div>
    </div>
    <div class="sub">Dicetak: ${escapeHtml(formatIndonesianDate(bundle.fetchedAt))}</div>
  </div>
  <div class="kpis">
    <div class="kpi"><div class="kpi-lbl">Kebun Terdaftar</div><div class="kpi-val">${bundle.overview.totalFarms}</div></div>
    <div class="kpi"><div class="kpi-lbl">Total Scan AI</div><div class="kpi-val">${bundle.overview.totalDiagnoses}</div></div>
    <div class="kpi"><div class="kpi-lbl">Kasus Bergejala</div><div class="kpi-val">${bundle.overview.diseasedDiagnoses}</div></div>
    <div class="kpi"><div class="kpi-lbl">Terkurasi (Approved/Corrected)</div><div class="kpi-val">${bundle.overview.approvedReviews + bundle.overview.correctedReviews}</div></div>
  </div>
  <h2>1. Distribusi 6 Kelas Daun Tomat</h2>
  <table>
    <thead><tr><th>Nama Penyakit</th><th>Kelas Model</th><th style="text-align:right">Jumlah</th></tr></thead>
    <tbody>${diseaseRows}</tbody>
  </table>
  <h2>2. Rekap Kebun &amp; Status Risiko Wilayah</h2>
  <table>
    <thead><tr><th>Nama Kebun</th><th>Pemilik</th><th>Lokasi</th><th>Risiko</th><th style="text-align:right">Scan</th></tr></thead>
    <tbody>${farmRows}</tbody>
  </table>
  <div class="foot">PANENPULSE — Grow Smarter. Harvest Better. · Mode data: ${bundle.mode === 'demo' ? 'Demo Admin' : 'Supabase Live RLS'}</div>
</body>
</html>`;

  popup.document.open();
  popup.document.write(html);
  popup.document.close();
  popup.focus();
  window.setTimeout(() => popup.print(), 250);
}
