import type { User } from '@supabase/supabase-js';
import type {
  DiagnosisRecord,
  Farm,
  InferenceResult,
  UserProfile,
  UserRole,
  WeatherRecord,
  WeatherSnapshot,
} from '@/types/domain';
import {
  canSeedFarmPlot,
  loadFarmPlotLayout,
  offsetIsoDate,
  saveFarmPlotLayout,
  getTodayIsoDate,
} from '@/services/farmPlotStorage';

export const DEMO_USER_ID = 'demo-farmer-panenpulse';
export const DEMO_USER_EMAIL = 'demo@panenpulse.id';
export const DEMO_USER_NAME = 'Petani Demo';
export const DEMO_ADMIN_ID = 'demo-admin-panenpulse';
export const DEMO_ADMIN_EMAIL = 'dinas-demo@panenpulse.id';
export const DEMO_ADMIN_NAME = 'Dinas Pertanian / PPL (Demo)';
export const DEMO_SUPER_ADMIN_ID = 'demo-superadmin-panenpulse';
export const DEMO_SUPER_ADMIN_EMAIL = 'superadmin-demo@panenpulse.id';
export const DEMO_SUPER_ADMIN_NAME = 'Super Admin (Demo)';
export const DEMO_DEFAULT_FARM_ID = 'demo-farm-lembang-01';

const DEMO_SESSION_KEY = 'panenpulse_demo_session_v1';
const DEMO_ROLE_KEY = 'panenpulse_demo_role_v1';
const DEMO_ADMIN_REGION_KEY = 'panenpulse_demo_admin_region_v1';
const DEMO_FARMS_KEY = 'panenpulse_demo_farms_v1';
const DEMO_DIAGNOSES_KEY = 'panenpulse_demo_diagnoses_v1';
const DEMO_WEATHER_KEY = 'panenpulse_demo_weather_v1';
const DEMO_PROFILE_KEY = 'panenpulse_demo_profile_v1';

export const DEMO_AUTH_CHANGE_EVENT = 'panenpulse:demo-auth-changed';

export function getDemoRole(): UserRole {
  if (typeof window === 'undefined') return 'farmer';
  try {
    const raw = window.localStorage.getItem(DEMO_ROLE_KEY);
    if (raw === 'super_admin') return 'super_admin';
    if (raw === 'admin') return 'admin';
    return 'farmer';
  } catch {
    return 'farmer';
  }
}

export function isDemoAdminActive(): boolean {
  return isDemoModeActive() && getDemoRole() === 'admin';
}

export function isDemoSuperAdminActive(): boolean {
  return isDemoModeActive() && getDemoRole() === 'super_admin';
}

export function getDemoAdminRegion(): string {
  if (typeof window === 'undefined') return 'Lembang, Jawa Barat';
  try {
    return (
      window.localStorage.getItem(DEMO_ADMIN_REGION_KEY)?.trim() ||
      'Lembang, Jawa Barat'
    );
  } catch {
    return 'Lembang, Jawa Barat';
  }
}

export function setDemoAdminRegion(region: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      DEMO_ADMIN_REGION_KEY,
      region.trim() || 'Semua Wilayah'
    );
  } catch {
    // Ignore storage errors
  }
  window.dispatchEvent(
    new CustomEvent(DEMO_AUTH_CHANGE_EVENT, {
      detail: { active: isDemoModeActive(), role: getDemoRole(), region },
    })
  );
}

export function buildDemoUser(role?: UserRole): User {
  const effectiveRole = role ?? getDemoRole();
  const isSuper = effectiveRole === 'super_admin';
  const isAdmin = effectiveRole === 'admin';
  const now = new Date().toISOString();
  return {
    id: isSuper
      ? DEMO_SUPER_ADMIN_ID
      : isAdmin
        ? DEMO_ADMIN_ID
        : DEMO_USER_ID,
    aud: 'authenticated',
    role: 'authenticated',
    email: isSuper
      ? DEMO_SUPER_ADMIN_EMAIL
      : isAdmin
        ? DEMO_ADMIN_EMAIL
        : DEMO_USER_EMAIL,
    email_confirmed_at: now,
    phone: '',
    confirmed_at: now,
    last_sign_in_at: now,
    app_metadata: {
      provider: 'demo',
      providers: ['demo'],
      role: effectiveRole,
    },
    user_metadata: {
      full_name: isSuper
        ? DEMO_SUPER_ADMIN_NAME
        : isAdmin
          ? DEMO_ADMIN_NAME
          : DEMO_USER_NAME,
      is_demo: true,
      role: effectiveRole,
    },
    identities: [],
    created_at: now,
    updated_at: now,
    is_anonymous: false,
  };
}

export function isDemoModeActive(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(DEMO_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

function seedDemoFarmAndPlotIfNeeded(): void {
  if (typeof window === 'undefined') return;
  try {
    const existingRaw = window.localStorage.getItem(DEMO_FARMS_KEY);
    if (!existingRaw) {
      const now = new Date().toISOString();
      const starterFarms: Farm[] = [
        {
          id: DEMO_DEFAULT_FARM_ID,
          userId: DEMO_USER_ID,
          name: 'Greenhouse Tomat Lembang (Demo)',
          location: 'Lembang, Jawa Barat',
          notes:
            'Kebun contoh siap pakai untuk mencoba pemetaan Kebun 3D, Data Tanaman, Cuaca, dan AI Diagnosis.',
          createdAt: now,
          updatedAt: now,
        },
      ];
      window.localStorage.setItem(DEMO_FARMS_KEY, JSON.stringify(starterFarms));
    }

    if (
      canSeedFarmPlot(DEMO_DEFAULT_FARM_ID) &&
      readJsonArray<Farm>(DEMO_FARMS_KEY).some((f) => f.id === DEMO_DEFAULT_FARM_ID)
    ) {
      const layout = loadFarmPlotLayout(DEMO_DEFAULT_FARM_ID);
      const today = getTodayIsoDate();
      const nowIso = new Date().toISOString();
      saveFarmPlotLayout({
        ...layout,
        bedCount: 2,
        rowsPerBed: 4,
        slots: {
          0: {
            plantedAt: offsetIsoDate(today, -68),
            variety: 'servo',
            disease: 'Healthy',
            note: 'Contoh tanaman dewasa',
            updatedAt: nowIso,
          },
          1: {
            plantedAt: offsetIsoDate(today, -42),
            variety: 'servo',
            disease: 'Healthy',
            updatedAt: nowIso,
          },
          2: {
            plantedAt: offsetIsoDate(today, -28),
            variety: 'gondol',
            disease: 'Healthy',
            note: 'Mulai berbunga serempak',
            updatedAt: nowIso,
          },
          4: {
            plantedAt: offsetIsoDate(today, -64),
            variety: 'servo',
            disease: 'Healthy',
            note: 'Contoh fase panen',
            updatedAt: nowIso,
          },
          5: {
            plantedAt: offsetIsoDate(today, -35),
            variety: 'gondol',
            disease: 'Healthy',
            updatedAt: nowIso,
          },
          6: {
            plantedAt: offsetIsoDate(today, -66),
            variety: 'servo',
            disease: 'Healthy',
            updatedAt: nowIso,
          },
          10: {
            plantedAt: offsetIsoDate(today, -39),
            variety: 'cherry',
            disease: 'Healthy',
            updatedAt: nowIso,
          },
          11: {
            plantedAt: offsetIsoDate(today, -58),
            variety: 'tymoti',
            disease: 'Healthy',
            updatedAt: nowIso,
          },
          13: {
            plantedAt: offsetIsoDate(today, -61),
            variety: 'cherry',
            disease: 'Healthy',
            updatedAt: nowIso,
          },
          14: {
            plantedAt: offsetIsoDate(today, -28),
            variety: 'servo',
            disease: 'Healthy',
            updatedAt: nowIso,
          },
          15: {
            plantedAt: offsetIsoDate(today, -69),
            variety: 'servo',
            disease: 'Healthy',
            updatedAt: nowIso,
          },
          8: {
            plantedAt: offsetIsoDate(today, -18),
            variety: 'tymoti',
            disease: 'Healthy',
            updatedAt: nowIso,
          },
          9: {
            plantedAt: offsetIsoDate(today, -60),
            variety: 'cherry',
            disease: 'Healthy',
            updatedAt: nowIso,
          },
        },
        updatedAt: nowIso,
      });
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function enableDemoSession(role: UserRole = 'farmer'): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DEMO_SESSION_KEY, '1');
    window.localStorage.setItem(DEMO_ROLE_KEY, role);
  } catch {
    // Ignore storage errors
  }
  seedDemoFarmAndPlotIfNeeded();
  window.dispatchEvent(
    new CustomEvent(DEMO_AUTH_CHANGE_EVENT, { detail: { active: true, role } })
  );
}

export function enableDemoAdminSession(region?: string): void {
  if (region && typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(DEMO_ADMIN_REGION_KEY, region.trim());
    } catch {
      // Ignore storage errors
    }
  }
  enableDemoSession('admin');
}

export function enableDemoSuperAdminSession(): void {
  enableDemoSession('super_admin');
}

export function disableDemoSession(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(DEMO_SESSION_KEY);
    window.localStorage.removeItem(DEMO_ROLE_KEY);
  } catch {
    // Ignore storage errors
  }
  window.dispatchEvent(
    new CustomEvent(DEMO_AUTH_CHANGE_EVENT, { detail: { active: false } })
  );
}

function readJsonArray<T>(key: string): T[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function writeJson(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    throw new Error(
      'Data demo belum tersimpan. Periksa ruang penyimpanan perangkat ini.'
    );
  }
}

function generateLocalId(prefix: string): string {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

// ============================================================================
// Demo Farms CRUD
// ============================================================================
export function listDemoFarms(): Farm[] {
  seedDemoFarmAndPlotIfNeeded();
  return readJsonArray<Farm>(DEMO_FARMS_KEY);
}

export function createDemoFarm(input: {
  name: string;
  location: string;
  notes?: string;
}): Farm {
  const now = new Date().toISOString();
  const farm: Farm = {
    id: generateLocalId('demo-farm'),
    userId: DEMO_USER_ID,
    name: input.name.trim(),
    location: input.location.trim(),
    notes: input.notes?.trim() || null,
    createdAt: now,
    updatedAt: now,
  };
  const next = [farm, ...listDemoFarms()];
  writeJson(DEMO_FARMS_KEY, next);
  return farm;
}

export function updateDemoFarm(
  farmId: string,
  input: { name: string; location: string; notes?: string }
): Farm {
  const farms = listDemoFarms();
  const idx = farms.findIndex((f) => f.id === farmId);
  if (idx < 0) {
    throw new Error('Kebun demo tidak ditemukan.');
  }
  const updated: Farm = {
    ...farms[idx]!,
    name: input.name.trim(),
    location: input.location.trim(),
    notes: input.notes?.trim() || null,
    updatedAt: new Date().toISOString(),
  };
  const next = [...farms];
  next[idx] = updated;
  writeJson(DEMO_FARMS_KEY, next);
  return updated;
}

export function deleteDemoFarm(farmId: string): void {
  const next = listDemoFarms().filter((f) => f.id !== farmId);
  writeJson(DEMO_FARMS_KEY, next);
}

// ============================================================================
// Demo Diagnoses CRUD (Stores ONLY real ONNX inference results run by user)
// ============================================================================
async function createCompactThumbnailDataUrl(
  file: File
): Promise<string | null> {
  if (typeof document === 'undefined' || typeof URL === 'undefined') {
    return null;
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Gagal membaca gambar thumbnail.'));
      el.src = objectUrl;
    });
    const maxDim = 320;
    const scale = Math.min(
      1,
      maxDim / Math.max(img.width || 1, img.height || 1)
    );
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, width, height);
    return canvas.toDataURL('image/jpeg', 0.72);
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function listDemoDiagnoses(limit = 50): DiagnosisRecord[] {
  return readJsonArray<DiagnosisRecord>(DEMO_DIAGNOSES_KEY).slice(0, limit);
}

export async function saveDemoDiagnosisRecord(params: {
  result: InferenceResult;
  farmId?: string | null;
  notes?: string;
  imageFile?: File | null;
}): Promise<DiagnosisRecord> {
  const farms = listDemoFarms();
  const matchedFarm = params.farmId
    ? (farms.find((f) => f.id === params.farmId) ?? null)
    : null;
  const thumbUrl = params.imageFile
    ? await createCompactThumbnailDataUrl(params.imageFile)
    : null;

  const record: DiagnosisRecord = {
    id: generateLocalId('demo-diag'),
    userId: DEMO_USER_ID,
    farmId: params.farmId || null,
    farmName: matchedFarm?.name ?? null,
    predictedClass: params.result.predictedClass,
    confidence: Number(params.result.confidence.toFixed(4)),
    isUncertain: params.result.isUncertain,
    probabilities: params.result.probabilities,
    modelVersion: params.result.modelVersion,
    inferenceDurationMs: params.result.inferenceDurationMs,
    backend: params.result.backend,
    imagePath: null,
    imageUrl: thumbUrl,
    notes: params.notes?.trim() || null,
    createdAt: new Date().toISOString(),
  };

  // Keep up to 30 most recent demo scans to stay well inside browser localStorage quota
  const existing = readJsonArray<DiagnosisRecord>(DEMO_DIAGNOSES_KEY);
  const next = [record, ...existing].slice(0, 30);
  writeJson(DEMO_DIAGNOSES_KEY, next);
  return record;
}

export function deleteDemoDiagnosisRecord(recordId: string): void {
  const next = readJsonArray<DiagnosisRecord>(DEMO_DIAGNOSES_KEY).filter(
    (item) => item.id !== recordId
  );
  writeJson(DEMO_DIAGNOSES_KEY, next);
}

// ============================================================================
// Demo Profile & Weather Records CRUD
// ============================================================================
export function getDemoProfile(): UserProfile {
  const now = new Date().toISOString();
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(DEMO_PROFILE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<UserProfile>;
        return {
          id: DEMO_USER_ID,
          fullName: parsed.fullName ?? DEMO_USER_NAME,
          defaultLocation: parsed.defaultLocation ?? 'Lembang, Jawa Barat',
          createdAt: parsed.createdAt ?? now,
          updatedAt: parsed.updatedAt ?? now,
        };
      }
    } catch {
      // Fall through to default
    }
  }
  return {
    id: DEMO_USER_ID,
    fullName: DEMO_USER_NAME,
    defaultLocation: 'Lembang, Jawa Barat',
    createdAt: now,
    updatedAt: now,
  };
}

export function upsertDemoProfile(input: {
  fullName: string;
  defaultLocation: string;
}): UserProfile {
  const prev = getDemoProfile();
  const next: UserProfile = {
    ...prev,
    fullName: input.fullName.trim() || DEMO_USER_NAME,
    defaultLocation: input.defaultLocation.trim(),
    updatedAt: new Date().toISOString(),
  };
  writeJson(DEMO_PROFILE_KEY, next);
  return next;
}

export function listDemoWeatherRecords(
  limit = 20,
  farmId?: string
): WeatherRecord[] {
  const all = readJsonArray<WeatherRecord>(DEMO_WEATHER_KEY);
  const filtered = farmId ? all.filter((r) => r.farmId === farmId) : all;
  return filtered.slice(0, limit);
}

export function saveDemoWeatherRecord(
  snapshot: WeatherSnapshot,
  farmId?: string | null
): void {
  const farms = listDemoFarms();
  const matchedFarm = farmId
    ? (farms.find((f) => f.id === farmId) ?? null)
    : null;
  const parsedObserved = new Date(snapshot.current.observedAt);
  const safeObservedAt = Number.isNaN(parsedObserved.getTime())
    ? new Date().toISOString()
    : parsedObserved.toISOString();

  const record: WeatherRecord = {
    id: generateLocalId('demo-weather'),
    userId: DEMO_USER_ID,
    farmId: farmId || null,
    farmName: matchedFarm?.name ?? null,
    locationName: snapshot.locationName,
    latitude: snapshot.latitude,
    longitude: snapshot.longitude,
    temperatureC: snapshot.current.temperatureC,
    relativeHumidity: snapshot.current.relativeHumidity,
    precipitationMm: snapshot.current.precipitationMm,
    windSpeedKmh: snapshot.current.windSpeedKmh,
    conditionLabel: snapshot.current.conditionLabel,
    source: snapshot.current.source,
    dataType: snapshot.current.dataType,
    observedAt: safeObservedAt,
    createdAt: new Date().toISOString(),
  };

  const next = [
    record,
    ...readJsonArray<WeatherRecord>(DEMO_WEATHER_KEY),
  ].slice(0, 40);
  writeJson(DEMO_WEATHER_KEY, next);
}

export function deleteDemoWeatherRecord(recordId: string): void {
  const next = readJsonArray<WeatherRecord>(DEMO_WEATHER_KEY).filter(
    (item) => item.id !== recordId
  );
  writeJson(DEMO_WEATHER_KEY, next);
}
