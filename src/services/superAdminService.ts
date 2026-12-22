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
  type AdminFarmerItem,
  type ModelMetadata,
  type ModelVersionRecord,
  type TomatoDiseaseClass,
  type UserRole,
} from '@/types/domain';

const DEMO_SA_USERS_KEY = 'panenpulse_demo_sa_users_v1';
const DEMO_SA_MODELS_KEY = 'panenpulse_demo_sa_models_v1';
const DEMO_AUDIT_LOGS_KEY = 'panenpulse_demo_audit_logs_v1';
const SUPER_ADMIN_DATA_CHANGED_EVENT = 'panenpulse:superadmin-data-changed';

export interface SuperAdminDashboardBundle {
  mode: 'live' | 'demo';
  users: AdminFarmerItem[];
  modelVersions: ModelVersionRecord[];
  auditLogs: AdminAuditLogItem[];
  totalFarms: number;
  totalDiagnoses: number;
  activeBroadcastsCount: number;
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
            createdAt: now,
          },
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
    writeJson(DEMO_SA_USERS_KEY, base);
  }

  return base.map((u) => ({
    ...u,
    farmCount: u.id === DEMO_USER_ID ? farmCount : 0,
    diagnosisCount: u.id === DEMO_USER_ID ? diagnosisCount : 0,
    updatedAt: now,
  }));
}

export async function fetchSuperAdminDashboardData(): Promise<SuperAdminDashboardBundle> {
  if (isDemoSuperAdminActive()) {
    const demoFarms = listDemoFarms();
    const demoDiagnoses = listDemoDiagnoses(100);
    const users = seedDemoUsers(demoFarms.length, demoDiagnoses.length);
    const modelVersions = await seedDemoModelVersions();
    const auditLogs = readJson<AdminAuditLogItem[]>(DEMO_AUDIT_LOGS_KEY, []);
    const demoBroadcasts = readJson<Array<{ isActive?: boolean }>>(
      'panenpulse_demo_admin_broadcasts_v1',
      []
    );

    return {
      mode: 'demo',
      users,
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
    modelsRes,
    auditRes,
    broadcastsRes,
  ] = await Promise.all([
    supabase
      .from('farmer_profiles')
      .select('id, full_name, default_location, role, created_at, updated_at')
      .order('created_at', { ascending: false }),
    supabase.from('farms').select('id, user_id'),
    supabase.from('diagnoses').select('id, user_id'),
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
  ]);

  if (profilesRes.error) throw new Error(profilesRes.error.message);
  if (farmsRes.error) throw new Error(farmsRes.error.message);
  if (diagnosesRes.error) throw new Error(diagnosesRes.error.message);
  if (modelsRes.error) throw new Error(modelsRes.error.message);

  let auditLogs: AdminAuditLogItem[] = [];
  if (auditRes.error) {
    schemaNotice =
      'Tabel admin_audit_logs belum tersedia di Supabase. Jalankan supabase/migrations/20261222_admin_dashboard.sql untuk mengaktifkan log audit.';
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

  const farmRows = (farmsRes.data ?? []) as Array<{ id: string; user_id: string }>;
  const diagRows = (diagnosesRes.data ?? []) as Array<{
    id: string;
    user_id: string;
  }>;

  const farmCountByUser = new Map<string, number>();
  farmRows.forEach((f) =>
    farmCountByUser.set(f.user_id, (farmCountByUser.get(f.user_id) ?? 0) + 1)
  );
  const diagCountByUser = new Map<string, number>();
  diagRows.forEach((d) =>
    diagCountByUser.set(d.user_id, (diagCountByUser.get(d.user_id) ?? 0) + 1)
  );

  const users: AdminFarmerItem[] = ((profilesRes.data ?? []) as RawProfile[]).map(
    (p) => ({
      id: p.id,
      fullName: p.full_name?.trim() || 'Belum mengisi nama',
      defaultLocation: p.default_location?.trim() || 'Belum diatur',
      role: normalizeRole(p.role),
      farmCount: farmCountByUser.get(p.id) ?? 0,
      diagnosisCount: diagCountByUser.get(p.id) ?? 0,
      createdAt: p.created_at,
      updatedAt: p.updated_at,
    })
  );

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

  if (isDemoSuperAdminActive()) {
    const stored = readJson<
      Array<{
        id: string;
        fullName: string;
        defaultLocation: string;
        role: UserRole;
        createdAt: string;
      }>
    >(DEMO_SA_USERS_KEY, []);
    const next = stored.map((u) =>
      u.id === input.targetUserId ? { ...u, role: input.nextRole } : u
    );
    writeJson(DEMO_SA_USERS_KEY, next);
  } else {
    if (!supabase) throw new Error('Supabase belum dikonfigurasi.');
    const { error } = await supabase
      .from('farmer_profiles')
      .update({ role: input.nextRole })
      .eq('id', input.targetUserId);
    if (error) {
      throw new Error(`Gagal mengubah peran pengguna: ${error.message}`);
    }
  }

  await recordAuditLog({
    actorId: input.actorId,
    actorName: input.actorName,
    actorRole: 'super_admin',
    category: 'role',
    action: 'Ubah Peran Akun',
    targetLabel: input.targetName,
    details: `${input.previousRole} -> ${input.nextRole}`,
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
