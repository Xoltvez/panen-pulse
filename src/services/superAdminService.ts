import { downloadCsv } from '@/lib/utils';
import {
  DEMO_ADMIN_ID,
  DEMO_ADMIN_NAME,
  DEMO_SUPER_ADMIN_ID,
  DEMO_SUPER_ADMIN_NAME,
  DEMO_USER_ID,
  DEMO_USER_NAME,
  isDemoModeActive,
  isDemoSuperAdminActive,
  listDemoDiagnoses,
  listDemoFarms,
} from '@/services/demoAccountService';
import { supabase } from '@/services/supabase';
import {
  TOMATO_DISEASE_CLASSES,
  type AdminAuditCategory,
  type AdminAuditLogItem,
  type AdminFarmDirectoryItem,
  type AdminFarmerItem,
  type AgriculturalAgencyItem,
  type ModelMetadata,
  type ModelVersionRecord,
  type TomatoDiseaseClass,
  type UserRole,
} from '@/types/domain';

const DEMO_SA_USERS_KEY = 'panenpulse_demo_sa_users_v1';
const DEMO_SA_MODELS_KEY = 'panenpulse_demo_sa_models_v1';
const DEMO_SA_AGENCIES_KEY = 'panenpulse_demo_sa_agencies_v1';
const DEMO_AUDIT_LOGS_KEY = 'panenpulse_demo_audit_logs_v1';
const SUPER_ADMIN_DATA_CHANGED_EVENT = 'panenpulse:superadmin-data-changed';

export interface SuperAdminDashboardBundle {
  mode: 'live' | 'demo';
  users: AdminFarmerItem[];
  agencies: AgriculturalAgencyItem[];
  farms: AdminFarmDirectoryItem[];
  modelVersions: ModelVersionRecord[];
  auditLogs: AdminAuditLogItem[];
  totalFarms: number;
  totalDiagnoses: number;
  activeBroadcastsCount: number;
  schemaNotice: string | null;
  fetchedAt: string;
}

interface RawNationalFarm {
  id: string;
  user_id: string;
  name: string;
  location: string;
  notes: string | null;
  created_at: string;
}

interface RawNationalDiagnosis {
  id: string;
  user_id: string;
  farm_id: string | null;
  predicted_class: TomatoDiseaseClass;
}

interface RawNationalWeather {
  farm_id: string;
  temperature_c: number;
  relative_humidity: number;
  observed_at: string;
}

interface RawProfile {
  id: string;
  full_name: string | null;
  default_location: string | null;
  role?: string | null;
  assigned_region?: string | null;
  created_at: string;
  updated_at: string;
}

interface RawAgency {
  id: string;
  agency_name: string;
  official_email: string;
  region: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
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

interface RawAuditLog {
  id: string;
  actor_id: string | null;
  actor_name: string;
  actor_role: UserRole;
  category: AdminAuditCategory;
  action: string;
  target_label: string;
  details: string | null;
  created_at: string;
}

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    window.dispatchEvent(new CustomEvent(SUPER_ADMIN_DATA_CHANGED_EVENT));
  } catch {
    // Ignore storage quota errors
  }
}

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function normalizeRole(raw?: string | null): UserRole {
  if (raw === 'super_admin') return 'super_admin';
  if (raw === 'admin') return 'admin';
  return 'farmer';
}

export async function recordAuditLog(input: {
  actorId: string | null;
  actorName: string;
  actorRole: UserRole;
  category: AdminAuditCategory;
  action: string;
  targetLabel: string;
  details?: string | null;
}): Promise<void> {
  const now = new Date().toISOString();
  if (isDemoModeActive()) {
    const item: AdminAuditLogItem = {
      id: generateId('audit'),
      actorId: input.actorId,
      actorName: input.actorName,
      actorRole: input.actorRole,
      category: input.category,
      action: input.action,
      targetLabel: input.targetLabel,
      details: input.details?.trim() || null,
      createdAt: now,
    };
    const next = [item, ...readJson<AdminAuditLogItem[]>(DEMO_AUDIT_LOGS_KEY, [])].slice(
      0,
      150
    );
    writeJson(DEMO_AUDIT_LOGS_KEY, next);
    return;
  }

  if (!supabase) return;
  // Best-effort insert (never blocks core mutation if table isn't migrated yet)
  await supabase
    .from('admin_audit_logs')
    .insert({
      actor_id: input.actorId,
      actor_name: input.actorName,
      actor_role: input.actorRole,
      category: input.category,
      action: input.action,
      target_label: input.targetLabel,
      details: input.details?.trim() || null,
    })
    .then(() => {}, () => {});
}

async function seedDemoModelVersions(): Promise<ModelVersionRecord[]> {
  const existing = readJson<ModelVersionRecord[] | null>(
    DEMO_SA_MODELS_KEY,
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
    notes: meta?.trainedOn
      ? `Dilatih pada ${meta.trainedOn} (eksekusi ONNX on-device WebGPU/WASM).`
      : 'Model ONNX on-device PANENPULSE.',
    isActive: true,
    createdAt: new Date().toISOString(),
  };

  writeJson(DEMO_SA_MODELS_KEY, [record]);
  return [record];
}

function seedDemoAgencies(): AgriculturalAgencyItem[] {
  const stored = readJson<AgriculturalAgencyItem[] | null>(
    DEMO_SA_AGENCIES_KEY,
    null
  );
  if (stored && stored.length > 0) return stored;

  const now = new Date().toISOString();
  const initial: AgriculturalAgencyItem[] = [
    {
      id: 'demo-agency-lembang',
      agencyName: 'Dinas Pertanian Bandung Barat (Lembang)',
      officialEmail: 'dinas-demo@panenpulse.id',
      region: 'Lembang, Jawa Barat',
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'demo-agency-banyumas',
      agencyName: 'Dinas Pertanian Kab. Banyumas',
      officialEmail: 'dinas.banyumas@panenpulse.id',
      region: 'Banyumas, Jawa Tengah',
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
  ];
  writeJson(DEMO_SA_AGENCIES_KEY, initial);
  return initial;
}

export function listDemoAgencies(): AgriculturalAgencyItem[] {
  return seedDemoAgencies().filter((a) => a.isActive);
}

function seedDemoUsers(
  farmCount: number,
  diagnosisCount: number
): AdminFarmerItem[] {
  const stored = readJson<
    Array<{
      id: string;
      fullName: string;
      defaultLocation: string;
      role: UserRole;
      assignedRegion?: string | null;
      createdAt: string;
    }> | null
  >(DEMO_SA_USERS_KEY, null);

  const now = new Date().toISOString();
  const base =
    stored && stored.length > 0
      ? stored
      : [
          {
            id: DEMO_SUPER_ADMIN_ID,
            fullName: DEMO_SUPER_ADMIN_NAME,
            defaultLocation: 'Pusat Sistem PANENPULSE',
            role: 'super_admin' as UserRole,
            assignedRegion: null,
            createdAt: now,
          },
          {
            id: DEMO_ADMIN_ID,
            fullName: DEMO_ADMIN_NAME,
            defaultLocation: 'Lembang, Jawa Barat',
            role: 'admin' as UserRole,
            assignedRegion: 'Lembang, Jawa Barat',
            createdAt: now,
          },
          {
            id: DEMO_USER_ID,
            fullName: DEMO_USER_NAME,
            defaultLocation: 'Lembang, Jawa Barat',
            role: 'farmer' as UserRole,
            assignedRegion: null,
            createdAt: now,
          },
        ];

  if (!stored) {
    writeJson(DEMO_SA_USERS_KEY, base);
  }

  return base.map((u) => ({
    ...u,
    assignedRegion: u.assignedRegion ?? (u.role === 'admin' ? u.defaultLocation : null),
    farmCount: u.id === DEMO_USER_ID ? farmCount : 0,
    diagnosisCount: u.id === DEMO_USER_ID ? diagnosisCount : 0,
    updatedAt: now,
  }));
}

function buildNationalFarmDirectory(params: {
  rawFarms: RawNationalFarm[];
  ownerNameByUserId: Map<string, string>;
  diagnoses: Array<{
    farmId: string | null;
    predictedClass: TomatoDiseaseClass;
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
        (d) => d.predictedClass === 'Healthy'
      ).length;
      const diseasedScans = totalScans - healthyScans;

      const diseaseCounts = new Map<
        Exclude<TomatoDiseaseClass, 'Healthy'>,
        number
      >();
      let hasLateBlight = false;
      farmScans.forEach((d) => {
        if (d.predictedClass !== 'Healthy') {
          if (d.predictedClass === 'Late Blight') hasLateBlight = true;
          diseaseCounts.set(
            d.predictedClass,
            (diseaseCounts.get(d.predictedClass) ?? 0) + 1
          );
        }
      });

      let dominantDisease: Exclude<TomatoDiseaseClass, 'Healthy'> | null = null;
      let topCount = 0;
      diseaseCounts.forEach((cnt, cls) => {
        if (cnt > topCount) {
          topCount = cnt;
          dominantDisease = cls;
        }
      });

      const diseasedRatio = totalScans > 0 ? diseasedScans / totalScans : 0;
      let riskLevel: AdminFarmDirectoryItem['riskLevel'] = 'belum_dipindai';
      if (totalScans > 0) {
        if (diseasedScans >= 2 || hasLateBlight || diseasedRatio >= 0.45) {
          riskLevel = 'kritis';
        } else if (diseasedScans > 0) {
          riskLevel = 'waspada';
        } else {
          riskLevel = 'sehat';
        }
      }

      const weather = latestWeatherByFarmId.get(farm.id);

      return {
        id: farm.id,
        name: farm.name,
        location: farm.location || 'Indonesia',
        ownerId: farm.user_id,
        ownerName: ownerNameByUserId.get(farm.user_id) ?? 'Petani PANENPULSE',
        notes: farm.notes,
        createdAt: farm.created_at,
        totalScans,
        healthyScans,
        diseasedScans,
        dominantDisease,
        riskLevel,
        latestTemperatureC: weather?.temperatureC ?? null,
        latestHumidity: weather?.relativeHumidity ?? null,
        latestWeatherAt: weather?.observedAt ?? null,
      };
    })
    .sort((a, b) => {
      const rank: Record<AdminFarmDirectoryItem['riskLevel'], number> = {
        kritis: 0,
        waspada: 1,
        sehat: 2,
        belum_dipindai: 3,
      };
      return rank[a.riskLevel] - rank[b.riskLevel] || b.totalScans - a.totalScans;
    });
}

export async function fetchSuperAdminDashboardData(): Promise<SuperAdminDashboardBundle> {
  if (isDemoSuperAdminActive()) {
    const demoFarms = listDemoFarms();
    const demoDiagnoses = listDemoDiagnoses(100);
    const users = seedDemoUsers(demoFarms.length, demoDiagnoses.length);
    const agencies = seedDemoAgencies();
    const modelVersions = await seedDemoModelVersions();
    const auditLogs = readJson<AdminAuditLogItem[]>(DEMO_AUDIT_LOGS_KEY, []);
    const demoBroadcasts = readJson<Array<{ isActive?: boolean }>>(
      'panenpulse_demo_admin_broadcasts_v1',
      []
    );

    const ownerNameByUserId = new Map<string, string>();
    users.forEach((u) => ownerNameByUserId.set(u.id, u.fullName));

    const farms = buildNationalFarmDirectory({
      rawFarms: demoFarms.map((f) => ({
        id: f.id,
        user_id: f.userId,
        name: f.name,
        location: f.location,
        notes: f.notes ?? null,
        created_at: f.createdAt,
      })),
      ownerNameByUserId,
      diagnoses: demoDiagnoses.map((d) => ({
        farmId: d.farmId ?? null,
        predictedClass: d.predictedClass,
      })),
      latestWeatherByFarmId: new Map(),
    });

    return {
      mode: 'demo',
      users,
      agencies,
      farms,
      modelVersions,
      auditLogs,
      totalFarms: demoFarms.length,
      totalDiagnoses: demoDiagnoses.length,
      activeBroadcastsCount: demoBroadcasts.filter((b) => b.isActive).length,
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
    weatherRes,
    modelsRes,
    auditRes,
    broadcastsRes,
    agenciesRes,
  ] = await Promise.all([
    supabase
      .from('farmer_profiles')
      .select(
        'id, full_name, default_location, role, assigned_region, created_at, updated_at'
      )
      .order('created_at', { ascending: false }),
    supabase
      .from('farms')
      .select('id, user_id, name, location, notes, created_at')
      .order('created_at', { ascending: false }),
    supabase
      .from('diagnoses')
      .select('id, user_id, farm_id, predicted_class')
      .order('created_at', { ascending: false })
      .limit(400),
    supabase
      .from('weather_logs')
      .select('farm_id, temperature_c, relative_humidity, observed_at')
      .order('observed_at', { ascending: false })
      .limit(200),
    supabase
      .from('model_versions')
      .select('*')
      .order('is_active', { ascending: false })
      .order('created_at', { ascending: false }),
    supabase
      .from('admin_audit_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(150),
    supabase.from('admin_broadcasts').select('id').eq('is_active', true),
    supabase
      .from('agricultural_agencies')
      .select('*')
      .order('created_at', { ascending: false }),
  ]);

  let rawProfiles: RawProfile[] = [];
  if (profilesRes.error) {
    const fallback = await supabase
      .from('farmer_profiles')
      .select('id, full_name, default_location, role, created_at, updated_at')
      .order('created_at', { ascending: false });
    if (fallback.error) throw new Error(fallback.error.message);
    rawProfiles = (fallback.data ?? []) as RawProfile[];
    schemaNotice =
      'Kolom assigned_region belum tersedia di Supabase. Jalankan migrasi supabase/migrations/20261222_admin_dashboard.sql.';
  } else {
    rawProfiles = (profilesRes.data ?? []) as RawProfile[];
  }

  if (farmsRes.error) throw new Error(farmsRes.error.message);
  if (diagnosesRes.error) throw new Error(diagnosesRes.error.message);
  if (modelsRes.error) throw new Error(modelsRes.error.message);

  let auditLogs: AdminAuditLogItem[] = [];
  if (auditRes.error) {
    schemaNotice =
      schemaNotice ??
      'Tabel admin_audit_logs belum tersedia di Supabase. Jalankan supabase/migrations/20261222_admin_dashboard.sql.';
  } else {
    auditLogs = ((auditRes.data ?? []) as RawAuditLog[]).map((row) => ({
      id: row.id,
      actorId: row.actor_id,
      actorName: row.actor_name,
      actorRole: normalizeRole(row.actor_role),
      category: row.category,
      action: row.action,
      targetLabel: row.target_label,
      details: row.details,
      createdAt: row.created_at,
    }));
  }

  let agencies: AgriculturalAgencyItem[] = [];
  if (agenciesRes.error) {
    schemaNotice =
      schemaNotice ??
      'Tabel agricultural_agencies belum tersedia di Supabase. Jalankan supabase/migrations/20261222_admin_dashboard.sql untuk mengelola unit Dinas Pertanian per wilayah.';
  } else {
    agencies = ((agenciesRes.data ?? []) as RawAgency[]).map((row) => ({
      id: row.id,
      agencyName: row.agency_name,
      officialEmail: row.official_email,
      region: row.region,
      isActive: Boolean(row.is_active),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));
  }

  const farmRows = (farmsRes.data ?? []) as RawNationalFarm[];
  const diagRows = (diagnosesRes.data ?? []) as RawNationalDiagnosis[];
  const weatherRows = (!weatherRes.error
    ? (weatherRes.data ?? [])
    : []) as RawNationalWeather[];

  const farmCountByUser = new Map<string, number>();
  farmRows.forEach((f) =>
    farmCountByUser.set(f.user_id, (farmCountByUser.get(f.user_id) ?? 0) + 1)
  );
  const diagCountByUser = new Map<string, number>();
  diagRows.forEach((d) =>
    diagCountByUser.set(d.user_id, (diagCountByUser.get(d.user_id) ?? 0) + 1)
  );

  const latestWeatherByFarmId = new Map<
    string,
    { temperatureC: number; relativeHumidity: number; observedAt: string }
  >();
  weatherRows.forEach((w) => {
    if (!latestWeatherByFarmId.has(w.farm_id)) {
      latestWeatherByFarmId.set(w.farm_id, {
        temperatureC: Number(w.temperature_c),
        relativeHumidity: Number(w.relative_humidity),
        observedAt: w.observed_at,
      });
    }
  });

  const ownerNameByUserId = new Map<string, string>();
  const users: AdminFarmerItem[] = rawProfiles.map((p) => {
    const fullName = p.full_name?.trim() || 'Belum mengisi nama';
    ownerNameByUserId.set(p.id, fullName);
    return {
      id: p.id,
      fullName,
      defaultLocation: p.default_location?.trim() || 'Belum diatur',
      role: normalizeRole(p.role),
      assignedRegion: p.assigned_region ?? null,
      farmCount: farmCountByUser.get(p.id) ?? 0,
      diagnosisCount: diagCountByUser.get(p.id) ?? 0,
      createdAt: p.created_at,
      updatedAt: p.updated_at,
    };
  });

  const farms = buildNationalFarmDirectory({
    rawFarms: farmRows,
    ownerNameByUserId,
    diagnoses: diagRows.map((d) => ({
      farmId: d.farm_id,
      predictedClass: d.predicted_class,
    })),
    latestWeatherByFarmId,
  });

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

  return {
    mode: 'live',
    users,
    agencies,
    farms,
    modelVersions,
    auditLogs,
    totalFarms: farmRows.length,
    totalDiagnoses: diagRows.length,
    activeBroadcastsCount: broadcastsRes.error
      ? 0
      : (broadcastsRes.data?.length ?? 0),
    schemaNotice,
    fetchedAt: new Date().toISOString(),
  };
}

export async function setAccountRole(input: {
  targetUserId: string;
  targetName: string;
  previousRole: UserRole;
  nextRole: UserRole;
  assignedRegion?: string | null;
  actorId: string;
  actorName: string;
}): Promise<void> {
  if (
    input.targetUserId === input.actorId &&
    input.nextRole !== 'super_admin'
  ) {
    throw new Error(
      'Super Admin tidak dapat menurunkan peran akunnya sendiri saat sedang aktif.'
    );
  }

  const nextRegion =
    input.nextRole === 'admin'
      ? input.assignedRegion?.trim() || 'Semua Wilayah'
      : null;

  if (isDemoSuperAdminActive()) {
    const stored = readJson<
      Array<{
        id: string;
        fullName: string;
        defaultLocation: string;
        role: UserRole;
        assignedRegion?: string | null;
        createdAt: string;
      }>
    >(DEMO_SA_USERS_KEY, []);
    const next = stored.map((u) =>
      u.id === input.targetUserId
        ? { ...u, role: input.nextRole, assignedRegion: nextRegion }
        : u
    );
    writeJson(DEMO_SA_USERS_KEY, next);
  } else {
    if (!supabase) throw new Error('Supabase belum dikonfigurasi.');
    const { error } = await supabase
      .from('farmer_profiles')
      .update({ role: input.nextRole, assigned_region: nextRegion })
      .eq('id', input.targetUserId);
    if (error) {
      throw new Error(`Gagal mengubah peran/wilayah pengguna: ${error.message}`);
    }
  }

  await recordAuditLog({
    actorId: input.actorId,
    actorName: input.actorName,
    actorRole: 'super_admin',
    category: 'role',
    action: 'Atur Peran & Wilayah Akun',
    targetLabel: input.targetName,
    details:
      input.nextRole === 'admin'
        ? `${input.previousRole} -> admin (Wilayah: ${nextRegion})`
        : `${input.previousRole} -> ${input.nextRole}`,
  });
}

export async function createAgriculturalAgency(input: {
  agencyName: string;
  officialEmail: string;
  region: string;
  actorId: string;
  actorName: string;
}): Promise<AgriculturalAgencyItem> {
  const agencyName = input.agencyName.trim();
  const officialEmail = input.officialEmail.trim().toLowerCase();
  const region = input.region.trim();

  if (!agencyName || !officialEmail || !region) {
    throw new Error('Nama Dinas, email resmi, dan wilayah kerja wajib diisi.');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(officialEmail)) {
    throw new Error('Format email resmi Dinas belum valid.');
  }

  const now = new Date().toISOString();
  let created: AgriculturalAgencyItem;

  if (isDemoSuperAdminActive()) {
    const existing = seedDemoAgencies();
    if (
      existing.some(
        (a) => a.officialEmail.toLowerCase() === officialEmail
      )
    ) {
      throw new Error('Email Dinas tersebut sudah terdaftar.');
    }
    created = {
      id: generateId('demo-agency'),
      agencyName,
      officialEmail,
      region,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };
    writeJson(DEMO_SA_AGENCIES_KEY, [created, ...existing]);
  } else {
    if (!supabase) throw new Error('Supabase belum dikonfigurasi.');
    const { data, error } = await supabase
      .from('agricultural_agencies')
      .insert({
        agency_name: agencyName,
        official_email: officialEmail,
        region,
        is_active: true,
        created_by: input.actorId,
      })
      .select('*')
      .single();
    if (error || !data) {
      throw new Error(
        `Gagal menambahkan unit Dinas (${error?.message ?? 'unknown'}). Pastikan migrasi SQL terbaru sudah dijalankan.`
      );
    }
    const row = data as RawAgency;
    created = {
      id: row.id,
      agencyName: row.agency_name,
      officialEmail: row.official_email,
      region: row.region,
      isActive: Boolean(row.is_active),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  await recordAuditLog({
    actorId: input.actorId,
    actorName: input.actorName,
    actorRole: 'super_admin',
    category: 'role',
    action: 'Tambah Unit Dinas Pertanian',
    targetLabel: `${agencyName} (${region})`,
    details: `Email resmi: ${officialEmail}`,
  });

  return created;
}

export async function updateAgriculturalAgency(input: {
  id: string;
  agencyName: string;
  region: string;
  isActive: boolean;
  actorId: string;
  actorName: string;
}): Promise<void> {
  const agencyName = input.agencyName.trim();
  const region = input.region.trim();

  if (isDemoSuperAdminActive()) {
    const next = seedDemoAgencies().map((a) =>
      a.id === input.id
        ? {
            ...a,
            agencyName,
            region,
            isActive: input.isActive,
            updatedAt: new Date().toISOString(),
          }
        : a
    );
    writeJson(DEMO_SA_AGENCIES_KEY, next);
  } else {
    if (!supabase) throw new Error('Supabase belum dikonfigurasi.');
    const { error } = await supabase
      .from('agricultural_agencies')
      .update({
        agency_name: agencyName,
        region,
        is_active: input.isActive,
      })
      .eq('id', input.id);
    if (error) {
      throw new Error(`Gagal memperbarui unit Dinas: ${error.message}`);
    }
  }

  await recordAuditLog({
    actorId: input.actorId,
    actorName: input.actorName,
    actorRole: 'super_admin',
    category: 'role',
    action: 'Perbarui Unit Dinas Pertanian',
    targetLabel: `${agencyName} (${region})`,
    details: input.isActive ? 'Status: Aktif' : 'Status: Nonaktif',
  });
}

export async function deleteAgriculturalAgency(input: {
  id: string;
  agencyName: string;
  actorId: string;
  actorName: string;
}): Promise<void> {
  if (isDemoSuperAdminActive()) {
    const next = seedDemoAgencies().filter((a) => a.id !== input.id);
    writeJson(DEMO_SA_AGENCIES_KEY, next);
  } else {
    if (!supabase) throw new Error('Supabase belum dikonfigurasi.');
    const { error } = await supabase
      .from('agricultural_agencies')
      .delete()
      .eq('id', input.id);
    if (error) {
      throw new Error(`Gagal menghapus unit Dinas: ${error.message}`);
    }
  }

  await recordAuditLog({
    actorId: input.actorId,
    actorName: input.actorName,
    actorRole: 'super_admin',
    category: 'role',
    action: 'Hapus Unit Dinas Pertanian',
    targetLabel: input.agencyName,
    details: null,
  });
}

export async function updateModelVersionRecord(input: {
  id: string;
  version: string;
  notes: string;
  actorId: string;
  actorName: string;
}): Promise<void> {
  const cleanNotes = input.notes.trim() || null;

  if (isDemoSuperAdminActive()) {
    const list = await seedDemoModelVersions();
    const next = list.map((m) =>
      m.id === input.id ? { ...m, notes: cleanNotes } : m
    );
    writeJson(DEMO_SA_MODELS_KEY, next);
  } else {
    if (!supabase) throw new Error('Supabase belum dikonfigurasi.');
    const { error } = await supabase
      .from('model_versions')
      .update({ notes: cleanNotes })
      .eq('id', input.id);
    if (error) {
      throw new Error(`Gagal memperbarui catatan model: ${error.message}`);
    }
  }

  await recordAuditLog({
    actorId: input.actorId,
    actorName: input.actorName,
    actorRole: 'super_admin',
    category: 'model',
    action: 'Perbarui Catatan Model AI',
    targetLabel: input.version,
    details: cleanNotes,
  });
}

export async function registerModelVersionEntry(input: {
  version: string;
  architecture: string;
  testAccuracyPct: number | null;
  macroF1Pct: number | null;
  modelSizeMb: number | null;
  notes: string;
  setAsActive: boolean;
  actorId: string;
  actorName: string;
}): Promise<void> {
  const version = input.version.trim();
  const architecture = input.architecture.trim() || 'MobileNetV3Small';
  if (!version) {
    throw new Error('Nama versi model (mis. v1.1.0) wajib diisi.');
  }

  const testAccuracy =
    input.testAccuracyPct !== null
      ? Number((input.testAccuracyPct / 100).toFixed(4))
      : null;
  const macroF1 =
    input.macroF1Pct !== null
      ? Number((input.macroF1Pct / 100).toFixed(4))
      : null;
  const cleanNotes = input.notes.trim() || null;

  if (isDemoSuperAdminActive()) {
    const list = await seedDemoModelVersions();
    const created: ModelVersionRecord = {
      id: generateId('demo-model'),
      version,
      architecture,
      inputSize: 224,
      classes: [...TOMATO_DISEASE_CLASSES],
      testAccuracy,
      macroF1,
      modelSizeMb: input.modelSizeMb,
      notes: cleanNotes,
      isActive: input.setAsActive,
      createdAt: new Date().toISOString(),
    };
    const next = [
      created,
      ...list.map((m) =>
        input.setAsActive ? { ...m, isActive: false } : m
      ),
    ];
    writeJson(DEMO_SA_MODELS_KEY, next);
  } else {
    if (!supabase) throw new Error('Supabase belum dikonfigurasi.');
    if (input.setAsActive) {
      await supabase
        .from('model_versions')
        .update({ is_active: false })
        .eq('is_active', true);
    }
    const { error } = await supabase.from('model_versions').insert({
      version,
      architecture,
      input_size: 224,
      classes: [...TOMATO_DISEASE_CLASSES],
      test_accuracy: testAccuracy,
      macro_f1: macroF1,
      model_size_mb: input.modelSizeMb,
      notes: cleanNotes,
      is_active: input.setAsActive,
    });
    if (error) {
      throw new Error(`Gagal mendaftarkan versi model: ${error.message}`);
    }
  }

  await recordAuditLog({
    actorId: input.actorId,
    actorName: input.actorName,
    actorRole: 'super_admin',
    category: 'model',
    action: 'Daftarkan Versi Model AI',
    targetLabel: `${architecture} ${version}`,
    details: input.setAsActive ? 'Ditetapkan sebagai versi aktif' : cleanNotes,
  });
}

export async function activateModelVersion(input: {
  id: string;
  version: string;
  actorId: string;
  actorName: string;
}): Promise<void> {
  if (isDemoSuperAdminActive()) {
    const list = await seedDemoModelVersions();
    const next = list.map((m) => ({ ...m, isActive: m.id === input.id }));
    writeJson(DEMO_SA_MODELS_KEY, next);
  } else {
    if (!supabase) throw new Error('Supabase belum dikonfigurasi.');
    await supabase
      .from('model_versions')
      .update({ is_active: false })
      .neq('id', input.id);
    const { error } = await supabase
      .from('model_versions')
      .update({ is_active: true })
      .eq('id', input.id);
    if (error) {
      throw new Error(`Gagal mengaktifkan versi model: ${error.message}`);
    }
  }

  await recordAuditLog({
    actorId: input.actorId,
    actorName: input.actorName,
    actorRole: 'super_admin',
    category: 'model',
    action: 'Aktifkan Versi Model AI',
    targetLabel: input.version,
    details: 'Ditetapkan sebagai versi produksi aktif',
  });
}

export function exportAuditLogsCsv(logs: AdminAuditLogItem[]): number {
  const stamp = new Date().toISOString().slice(0, 10);
  downloadCsv(
    `panenpulse-audit-log-${stamp}.csv`,
    ['Waktu', 'Aktor', 'Peran', 'Kategori', 'Aksi', 'Target', 'Detail'],
    logs.map((l) => [
      l.createdAt,
      l.actorName,
      l.actorRole,
      l.category,
      l.action,
      l.targetLabel,
      l.details ?? '',
    ])
  );
  return logs.length;
}

export function subscribeSuperAdminRealtime(onChange: () => void): () => void {
  let timer: number | null = null;
  const trigger = () => {
    if (typeof window === 'undefined') return;
    if (timer !== null) window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      timer = null;
      onChange();
    }, 400);
  };

  const onStorage = (e: StorageEvent) => {
    if (!e.key || e.key.startsWith('panenpulse_demo_')) trigger();
  };
  const onCustom = () => trigger();

  if (typeof window !== 'undefined') {
    window.addEventListener('storage', onStorage);
    window.addEventListener(SUPER_ADMIN_DATA_CHANGED_EVENT, onCustom);
    window.addEventListener('panenpulse:admin-data-changed', onCustom);
  }

  const client = !isDemoModeActive() ? supabase : null;
  const channel = client
    ? client
        .channel('panenpulse-superadmin-realtime')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'farmer_profiles' },
          trigger
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'model_versions' },
          trigger
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'admin_audit_logs' },
          trigger
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'farms' },
          trigger
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'diagnoses' },
          trigger
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'agricultural_agencies' },
          trigger
        )
        .subscribe()
    : null;

  return () => {
    if (typeof window !== 'undefined') {
      if (timer !== null) window.clearTimeout(timer);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener(SUPER_ADMIN_DATA_CHANGED_EVENT, onCustom);
      window.removeEventListener('panenpulse:admin-data-changed', onCustom);
    }
    if (client && channel) {
      void client.removeChannel(channel);
    }
  };
}
