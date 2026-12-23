import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Building2,
  CheckCircle2,
  Cpu,
  Download,
  Edit3,
  LogOut,
  MapPin,
  Moon,
  Plus,
  ScrollText,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sprout,
  Sun,
  Trash2,
  User,
  Users,
} from 'lucide-react';
import { Alert } from '@/components/ui/Alert';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { ResponsiveModal } from '@/components/ui/ResponsiveModal';
import { Skeleton } from '@/components/ui/Skeleton';
import { useAuth } from '@/hooks/useAuth';
import {
  ALL_REGIONS_LABEL,
  INDONESIA_AGRICULTURE_REGIONS,
} from '@/data/regions';
import {
  activateModelVersion,
  createAgriculturalAgency,
  deleteAgriculturalAgency,
  exportAuditLogsCsv,
  fetchSuperAdminDashboardData,
  registerModelVersionEntry,
  setAccountRole,
  subscribeSuperAdminRealtime,
  updateAgriculturalAgency,
  updateModelVersionRecord,
  type SuperAdminDashboardBundle,
} from '@/services/superAdminService';
import {
  loadUserPreferences,
  saveUserPreferences,
  type DashboardTheme,
} from '@/services/userPreferences';
import type {
  AdminAuditCategory,
  ModelVersionRecord,
  UserRole,
} from '@/types/domain';
import { cn, formatIndonesianDate } from '@/lib/utils';

export type SuperAdminSection =
  | 'overview'
  | 'users'
  | 'models'
  | 'audit'
  | 'settings';

const SECTION_META: Record<
  SuperAdminSection,
  { title: string; subtitle: string }
> = {
  overview: {
    title: 'Overview Sistem',
    subtitle:
      'Pusat tata kelola teknis PANENPULSE: distribusi peran pengguna, versi model AI aktif, keamanan RLS, dan aktivitas audit.',
  },
  users: {
    title: 'Pengguna & Peran',
    subtitle:
      'Tetapkan hak akses akun Petani, Dinas / Badan Pertanian (PPL), dan Super Admin secara terisolasi.',
  },
  models: {
    title: 'Registri Model AI',
    subtitle:
      'Kelola versi model ONNX on-device, metrik evaluasi terukur, catatan rilis, dan aktivasi versi produksi.',
  },
  audit: {
    title: 'Log Audit Aktivitas',
    subtitle:
      'Kronologi transparan perubahan peran, pembaruan model AI, kurasi scan, katalog penyakit, dan peringatan dini.',
  },
  settings: {
    title: 'Profil & Pengaturan Super Admin',
    subtitle:
      'Informasi profil akun Super Admin, tema tampilan portal, dan kontrol sesi autentikasi aktif.',
  },
};

function getRoleMeta(role: UserRole): { label: string; tone: BadgeTone } {
  switch (role) {
    case 'super_admin':
      return { label: 'Super Admin', tone: 'forest' };
    case 'admin':
      return { label: 'Dinas / PPL', tone: 'info' };
    default:
      return { label: 'Petani', tone: 'neutral' };
  }
}

function getAuditCategoryMeta(category: AdminAuditCategory): {
  label: string;
  tone: BadgeTone;
} {
  switch (category) {
    case 'role':
      return { label: 'Peran', tone: 'forest' };
    case 'model':
      return { label: 'Model AI', tone: 'info' };
    case 'broadcast':
      return { label: 'Peringatan', tone: 'warning' };
    case 'disease':
      return { label: 'Katalog', tone: 'neutral' };
    default:
      return { label: 'Kurasi AI', tone: 'healthy' };
  }
}

export function SuperAdminAccessGate() {
  const { user, userRole, isDemo, signInAsDemoSuperAdmin, signOut } = useAuth();
  const navigate = useNavigate();

  const homeTarget = userRole === 'admin' ? '/admin' : '/dashboard';
  const homeLabel =
    userRole === 'admin'
      ? 'Kembali ke Portal Dinas / PPL'
      : 'Kembali ke Dashboard Petani';

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F3F4F1] p-4">
      <Card className="w-full max-w-md p-6 sm:p-8 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EAF4EE] text-[#174C38]">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <h1 className="mt-4 font-display text-xl font-bold text-[#18231D]">
          {!user
            ? 'Portal Khusus Super Admin'
            : 'Akses Ditolak (Khusus Super Admin)'}
        </h1>
        <p className="mx-auto mt-2 text-xs sm:text-sm leading-relaxed text-[#5E6D64]">
          {!user
            ? 'Portal Super Admin menangani tata kelola peran (Petani, Dinas/PPL, Super Admin), registri model AI, dan audit keamanan sistem.'
            : 'Akun aktif Anda tidak memiliki peran Super Admin. Setiap portal dipisahkan secara ketat demi keamanan sistem.'}
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          {!user ? (
            <>
              <Button
                type="button"
                className="w-full"
                onClick={() => navigate('/super-admin/login')}
              >
                Masuk Akun Super Admin
              </Button>
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={() => {
                  signInAsDemoSuperAdmin();
                  navigate('/super-admin', { replace: true });
                }}
              >
                Masuk Demo Super Admin (1-Klik)
              </Button>
              <Link
                to="/"
                className="mt-1 text-xs font-medium text-[#5E6D64] hover:text-[#174C38]"
              >
                Kembali ke Beranda
              </Link>
            </>
          ) : (
            <>
              <Link to={homeTarget}>
                <Button type="button" className="w-full">
                  {homeLabel}
                </Button>
              </Link>
              {isDemo ? (
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={() => {
                    signInAsDemoSuperAdmin();
                    navigate('/super-admin', { replace: true });
                  }}
                >
                  Beralih ke Demo Super Admin
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={async () => {
                    await signOut();
                    navigate('/super-admin/login', { replace: true });
                  }}
                >
                  Keluar &amp; Login Super Admin
                </Button>
              )}
            </>
          )}
        </div>
      </Card>
    </div>
  );
}

export function SuperAdminPage({ section }: { section: SuperAdminSection }) {
  const { user, isSuperAdmin, isDemo, signOut } = useAuth();
  const navigate = useNavigate();

  const [bundle, setBundle] = useState<SuperAdminDashboardBundle | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const [theme, setTheme] = useState<DashboardTheme>(
    () => loadUserPreferences().dashboardTheme
  );

  // Users & Regional Agencies state
  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [addAgencyOpen, setAddAgencyOpen] = useState(false);
  const [newAgencyName, setNewAgencyName] = useState('');
  const [newAgencyEmail, setNewAgencyEmail] = useState('');
  const [newAgencyRegion, setNewAgencyRegion] = useState<string>(
    INDONESIA_AGRICULTURE_REGIONS[0]?.label ?? 'Banyumas, Jawa Tengah'
  );
  const [newAgencyCustomRegion, setNewAgencyCustomRegion] = useState('');
  const [savingAgency, setSavingAgency] = useState(false);
  const [busyAgencyId, setBusyAgencyId] = useState<string | null>(null);

  // Models modals state
  const [editingModel, setEditingModel] = useState<ModelVersionRecord | null>(
    null
  );
  const [modelNotesDraft, setModelNotesDraft] = useState('');
  const [savingModel, setSavingModel] = useState(false);
  const [addModelOpen, setAddModelOpen] = useState(false);
  const [newModelVersion, setNewModelVersion] = useState('');
  const [newModelArch, setNewModelArch] = useState('MobileNetV3Small');
  const [newModelAcc, setNewModelAcc] = useState('');
  const [newModelF1, setNewModelF1] = useState('');
  const [newModelSize, setNewModelSize] = useState('');
  const [newModelNotes, setNewModelNotes] = useState('');
  const [newModelActive, setNewModelActive] = useState(false);

  // Audit filter
  const [auditFilter, setAuditFilter] = useState<'all' | AdminAuditCategory>(
    'all'
  );

  const actorName =
    (typeof user?.user_metadata?.full_name === 'string' &&
      user.user_metadata.full_name) ||
    user?.email ||
    'Super Admin';

  const loadData = useCallback(async () => {
    if (!isSuperAdmin) return;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const data = await fetchSuperAdminDashboardData();
      setBundle(data);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Gagal memuat data Portal Super Admin.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [isSuperAdmin]);

  useEffect(() => {
    if (!isSuperAdmin) return;
    void loadData();
    const unsub = subscribeSuperAdminRealtime(() => {
      void loadData();
    });
    return unsub;
  }, [isSuperAdmin, loadData]);

  useEffect(() => {
    setFeedbackBanner(null);
  }, [section]);

  const roleCounts = useMemo(() => {
    if (!bundle) {
      return { farmer: 0, admin: 0, super_admin: 0 };
    }
    return {
      farmer: bundle.users.filter((u) => u.role === 'farmer').length,
      admin: bundle.users.filter((u) => u.role === 'admin').length,
      super_admin: bundle.users.filter((u) => u.role === 'super_admin').length,
    };
  }, [bundle]);

  const activeModel = useMemo(() => {
    if (!bundle) return null;
    return (
      bundle.modelVersions.find((m) => m.isActive) ??
      bundle.modelVersions[0] ??
      null
    );
  }, [bundle]);

  const filteredUsers = useMemo(() => {
    if (!bundle) return [];
    const q = userSearch.trim().toLowerCase();
    return bundle.users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        u.fullName.toLowerCase().includes(q) ||
        u.defaultLocation.toLowerCase().includes(q)
      );
    });
  }, [bundle, userSearch, roleFilter]);

  const filteredAuditLogs = useMemo(() => {
    if (!bundle) return [];
    if (auditFilter === 'all') return bundle.auditLogs;
    return bundle.auditLogs.filter((l) => l.category === auditFilter);
  }, [bundle, auditFilter]);

  const handleRoleChange = async (
    targetId: string,
    targetName: string,
    prevRole: UserRole,
    nextRole: UserRole,
    nextRegion?: string | null
  ) => {
    if (!user) return;
    setBusyUserId(targetId);
    setFeedbackBanner(null);
    try {
      await setAccountRole({
        targetUserId: targetId,
        targetName,
        previousRole: prevRole,
        nextRole,
        assignedRegion: nextRegion,
        actorId: user.id,
        actorName,
      });
      await loadData();
      setFeedbackBanner({
        type: 'success',
        message:
          nextRole === 'admin'
            ? `Akun ${targetName} ditetapkan sebagai Dinas / PPL (${nextRegion || ALL_REGIONS_LABEL}).`
            : `Peran ${targetName} berhasil diperbarui menjadi ${getRoleMeta(nextRole).label}.`,
      });
    } catch (err) {
      setFeedbackBanner({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Gagal memperbarui peran.',
      });
    } finally {
      setBusyUserId(null);
    }
  };

  const handleCreateAgency = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const resolvedRegion =
      newAgencyRegion === '__custom__'
        ? newAgencyCustomRegion.trim()
        : newAgencyRegion.trim();
    if (!resolvedRegion) {
      setFeedbackBanner({
        type: 'error',
        message: 'Wilayah kerja Dinas Pertanian wajib diisi.',
      });
      return;
    }
    setSavingAgency(true);
    setFeedbackBanner(null);
    try {
      await createAgriculturalAgency({
        agencyName: newAgencyName,
        officialEmail: newAgencyEmail,
        region: resolvedRegion,
        actorId: user.id,
        actorName,
      });
      setAddAgencyOpen(false);
      setNewAgencyName('');
      setNewAgencyEmail('');
      setNewAgencyCustomRegion('');
      await loadData();
      setFeedbackBanner({
        type: 'success',
        message: `Unit Dinas untuk wilayah ${resolvedRegion} berhasil ditambahkan.`,
      });
    } catch (err) {
      setFeedbackBanner({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Gagal menambahkan unit Dinas Pertanian.',
      });
    } finally {
      setSavingAgency(false);
    }
  };

  const handleToggleAgency = async (
    agencyId: string,
    agencyName: string,
    region: string,
    nextActive: boolean
  ) => {
    if (!user) return;
    setBusyAgencyId(agencyId);
    setFeedbackBanner(null);
    try {
      await updateAgriculturalAgency({
        id: agencyId,
        agencyName,
        region,
        isActive: nextActive,
        actorId: user.id,
        actorName,
      });
      await loadData();
      setFeedbackBanner({
        type: 'success',
        message: `${agencyName} berhasil ${nextActive ? 'diaktifkan' : 'dinonaktifkan'}.`,
      });
    } catch (err) {
      setFeedbackBanner({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Gagal memperbarui unit Dinas.',
      });
    } finally {
      setBusyAgencyId(null);
    }
  };

  const handleDeleteAgency = async (agencyId: string, agencyName: string) => {
    if (!user) return;
    setBusyAgencyId(agencyId);
    setFeedbackBanner(null);
    try {
      await deleteAgriculturalAgency({
        id: agencyId,
        agencyName,
        actorId: user.id,
        actorName,
      });
      await loadData();
      setFeedbackBanner({
        type: 'success',
        message: `Unit ${agencyName} berhasil dihapus.`,
      });
    } catch (err) {
      setFeedbackBanner({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Gagal menghapus unit Dinas.',
      });
    } finally {
      setBusyAgencyId(null);
    }
  };

  const handleSaveModelNotes = async () => {
    if (!user || !editingModel) return;
    setSavingModel(true);
    setFeedbackBanner(null);
    try {
      await updateModelVersionRecord({
        id: editingModel.id,
        version: editingModel.version,
        notes: modelNotesDraft,
        actorId: user.id,
        actorName,
      });
      setEditingModel(null);
      await loadData();
      setFeedbackBanner({
        type: 'success',
        message: `Catatan rilis model ${editingModel.version} berhasil disimpan.`,
      });
    } catch (err) {
      setFeedbackBanner({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Gagal menyimpan catatan model.',
      });
    } finally {
      setSavingModel(false);
    }
  };

  const handleRegisterModel = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSavingModel(true);
    setFeedbackBanner(null);
    try {
      await registerModelVersionEntry({
        version: newModelVersion,
        architecture: newModelArch,
        testAccuracyPct: newModelAcc ? Number(newModelAcc) : null,
        macroF1Pct: newModelF1 ? Number(newModelF1) : null,
        modelSizeMb: newModelSize ? Number(newModelSize) : null,
        notes: newModelNotes,
        setAsActive: newModelActive,
        actorId: user.id,
        actorName,
      });
      setAddModelOpen(false);
      setNewModelVersion('');
      setNewModelAcc('');
      setNewModelF1('');
      setNewModelSize('');
      setNewModelNotes('');
      setNewModelActive(false);
      await loadData();
      setFeedbackBanner({
        type: 'success',
        message: 'Versi model AI baru berhasil didaftarkan ke registri.',
      });
    } catch (err) {
      setFeedbackBanner({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Gagal mendaftarkan model.',
      });
    } finally {
      setSavingModel(false);
    }
  };

  const handleActivateModel = async (model: ModelVersionRecord) => {
    if (!user) return;
    setSavingModel(true);
    setFeedbackBanner(null);
    try {
      await activateModelVersion({
        id: model.id,
        version: model.version,
        actorId: user.id,
        actorName,
      });
      await loadData();
      setFeedbackBanner({
        type: 'success',
        message: `Model ${model.version} ditetapkan sebagai versi aktif produksi.`,
      });
    } catch (err) {
      setFeedbackBanner({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Gagal mengaktifkan model.',
      });
    } finally {
      setSavingModel(false);
    }
  };

  const handleThemeChange = (nextTheme: DashboardTheme) => {
    setTheme(nextTheme);
    saveUserPreferences({ dashboardTheme: nextTheme });
    setFeedbackBanner({
      type: 'success',
      message: `Tema tampilan diubah ke mode ${nextTheme === 'dark' ? 'Gelap (Forest Obsidian)' : 'Terang'}.`,
    });
  };

  const meta = SECTION_META[section];

  return (
    <div className="space-y-5 min-w-0">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#18231D]">
            {meta.title}
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-[#5E6D64]">
            {meta.subtitle}
          </p>
        </div>

        {(section === 'users' || section === 'models') && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {section === 'users' && (
              <Button
                type="button"
                size="sm"
                leftIcon={<Plus className="h-3.5 w-3.5" />}
                onClick={() => setAddAgencyOpen(true)}
              >
                Tambah Dinas Pertanian
              </Button>
            )}
            {section === 'models' && (
              <Button
                type="button"
                size="sm"
                leftIcon={<Plus className="h-3.5 w-3.5" />}
                onClick={() => setAddModelOpen(true)}
              >
                Daftarkan Versi
              </Button>
            )}
          </div>
        )}
      </div>

      {bundle?.schemaNotice && (
        <Alert tone="warning" title="Migrasi SQL Diperlukan">
          {bundle.schemaNotice}
        </Alert>
      )}
      {errorMsg && (
        <Alert tone="danger" title="Gagal Memuat Data Super Admin">
          {errorMsg}
        </Alert>
      )}
      {feedbackBanner && (
        <Alert tone={feedbackBanner.type === 'success' ? 'healthy' : 'danger'}>
          {feedbackBanner.message}
        </Alert>
      )}

      {isLoading && !bundle && section !== 'settings' && (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Skeleton className="h-28 rounded-3xl" />
            <Skeleton className="h-28 rounded-3xl" />
            <Skeleton className="h-28 rounded-3xl" />
            <Skeleton className="h-28 rounded-3xl" />
          </div>
          <Skeleton className="h-64 rounded-3xl" />
        </div>
      )}

      {/* ==================== OVERVIEW SISTEM ==================== */}
      {bundle && section === 'overview' && (
        <div className="space-y-5">
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#5E6D64]">
                  Total Akun Sistem
                </span>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF4EE] text-[#174C38]">
                  <Users className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-2 font-display text-2xl font-bold text-[#18231D]">
                {bundle.users.length}
              </p>
              <p className="mt-1 text-[11px] text-[#5E6D64]">
                {roleCounts.farmer} petani · {roleCounts.admin} Dinas/PPL ·{' '}
                {roleCounts.super_admin} super admin
              </p>
            </Card>

            <Card className="p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#5E6D64]">
                  Model AI Aktif
                </span>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF4EE] text-[#174C38]">
                  <Cpu className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-2 font-display text-2xl font-bold text-[#18231D]">
                {activeModel?.version ?? '-'}
              </p>
              <p className="mt-1 text-[11px] text-[#5E6D64]">
                {activeModel?.testAccuracy !== null && activeModel
                  ? `Akurasi ${(activeModel.testAccuracy * 100).toFixed(2)}% · ${activeModel.modelSizeMb ?? '-'} MB`
                  : activeModel?.architecture ?? 'Belum terdaftar'}
              </p>
            </Card>

            <Card className="p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#5E6D64]">
                  Ekosistem Aktif
                </span>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF4EE] text-[#174C38]">
                  <Sprout className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-2 font-display text-2xl font-bold text-[#18231D]">
                {bundle.totalFarms} Kebun
              </p>
              <p className="mt-1 text-[11px] text-[#5E6D64]">
                {bundle.totalDiagnoses} scan AI · {bundle.activeBroadcastsCount}{' '}
                peringatan aktif
              </p>
            </Card>

            <Card className="p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#5E6D64]">
                  Rekaman Audit
                </span>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF4EE] text-[#174C38]">
                  <ScrollText className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-2 font-display text-2xl font-bold text-[#18231D]">
                {bundle.auditLogs.length}
              </p>
              <p className="mt-1 text-[11px] text-[#5E6D64]">
                Jejak perubahan peran, model &amp; kurasi
              </p>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="p-5 space-y-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#174C38]" />
                <h2 className="font-display text-sm font-bold text-[#18231D]">
                  Matriks Isolasi 3 Portal &amp; Keamanan RLS
                </h2>
              </div>
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between rounded-2xl border border-[#E6E8E3] bg-[#F6F7F4] px-3.5 py-2.5">
                  <div>
                    <p className="font-semibold text-[#18231D]">
                      Portal Petani (<code>/dashboard</code>)
                    </p>
                    <p className="text-[11px] text-[#5E6D64]">
                      Kebun 3D, Data Tanaman, AI Diagnosis, Cuaca, Riwayat
                    </p>
                  </div>
                  <Badge tone="neutral">{roleCounts.farmer} akun</Badge>
                </div>
                <div className="flex items-center justify-between rounded-2xl border border-[#E6E8E3] bg-[#F6F7F4] px-3.5 py-2.5">
                  <div>
                    <p className="font-semibold text-[#18231D]">
                      Portal Dinas / Badan Pertanian (<code>/admin</code>)
                    </p>
                    <p className="text-[11px] text-[#5E6D64]">
                      Monitoring Wilayah, Kurasi AI, Peringatan Dini, Katalog,
                      Laporan
                    </p>
                  </div>
                  <Badge tone="info">{roleCounts.admin} akun</Badge>
                </div>
                <div className="flex items-center justify-between rounded-2xl border border-[#E6E8E3] bg-[#F6F7F4] px-3.5 py-2.5">
                  <div>
                    <p className="font-semibold text-[#18231D]">
                      Portal Super Admin (<code>/super-admin</code>)
                    </p>
                    <p className="text-[11px] text-[#5E6D64]">
                      Penetapan Peran, Registri Model AI, Audit Log Keamanan
                    </p>
                  </div>
                  <Badge tone="forest">{roleCounts.super_admin} akun</Badge>
                </div>
              </div>
            </Card>

            <Card className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ScrollText className="h-4 w-4 text-[#174C38]" />
                  <h2 className="font-display text-sm font-bold text-[#18231D]">
                    Aktivitas Audit Terbaru
                  </h2>
                </div>
                <Link
                  to="/super-admin/audit"
                  className="text-xs font-semibold text-[#174C38] hover:underline"
                >
                  Lihat Semua
                </Link>
              </div>
              {bundle.auditLogs.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#DCE5DF] bg-[#F6F7F4] p-5 text-center text-xs text-[#5E6D64]">
                  Belum ada log audit tercatat. Perubahan peran, pembaruan model
                  AI, atau tindakan Dinas/PPL akan muncul otomatis di sini.
                </div>
              ) : (
                <div className="space-y-2">
                  {bundle.auditLogs.slice(0, 5).map((log) => {
                    const cat = getAuditCategoryMeta(log.category);
                    return (
                      <div
                        key={log.id}
                        className="flex items-start justify-between gap-2 rounded-2xl border border-[#E6E8E3] bg-[#F6F7F4] px-3.5 py-2.5 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge tone={cat.tone}>{cat.label}</Badge>
                            <span className="font-semibold text-[#18231D]">
                              {log.action}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-[11px] text-[#5E6D64]">
                            {log.actorName} · Target:{' '}
                            <strong>{log.targetLabel}</strong>
                          </p>
                        </div>
                        <span className="shrink-0 text-[10px] text-[#718078]">
                          {formatIndonesianDate(log.createdAt)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          </div>
        </div>
      )}

      {/* ==================== PENGGUNA & PERAN + UNIT DINAS ==================== */}
      {bundle && section === 'users' && (
        <div className="space-y-5">
          {/* Regional Agencies Directory */}
          <Card className="p-5 space-y-3.5">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-[#174C38]" />
                <div>
                  <h2 className="font-display text-sm font-bold text-[#18231D]">
                    Unit Dinas / Badan Pertanian per Wilayah (
                    {bundle.agencies.length})
                  </h2>
                  <p className="text-[11px] text-[#5E6D64]">
                    Saat email resmi Dinas mendaftar atau login, akun otomatis
                    mendapat peran Dinas / PPL khusus wilayah kerjanya.
                  </p>
                </div>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                leftIcon={<Plus className="h-3.5 w-3.5" />}
                onClick={() => setAddAgencyOpen(true)}
              >
                Tambah Dinas
              </Button>
            </div>

            {bundle.agencies.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#DCE5DF] bg-[#F6F7F4] p-5 text-center text-xs text-[#5E6D64]">
                Belum ada unit Dinas Pertanian terdaftar. Klik{' '}
                <strong>Tambah Dinas</strong> untuk menambahkan wilayah kerja
                baru (mis. Dinas Pertanian Kab. Banyumas).
              </div>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {bundle.agencies.map((agency) => {
                  const isBusy = busyAgencyId === agency.id;
                  return (
                    <div
                      key={agency.id}
                      className="flex flex-col justify-between gap-3 rounded-2xl border border-[#E6E8E3] bg-[#F6F7F4] p-3.5"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-display text-sm font-bold text-[#18231D]">
                            {agency.agencyName}
                          </p>
                          <Badge
                            tone={agency.isActive ? 'healthy' : 'neutral'}
                          >
                            {agency.isActive ? 'Aktif' : 'Nonaktif'}
                          </Badge>
                        </div>
                        <p className="flex items-center gap-1 text-xs text-[#174C38] font-semibold">
                          <MapPin className="h-3.5 w-3.5 shrink-0" />
                          <span>{agency.region}</span>
                        </p>
                        <p className="text-[11px] text-[#5E6D64]">
                          Email resmi: <code>{agency.officialEmail}</code>
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          isLoading={isBusy}
                          onClick={() =>
                            void handleToggleAgency(
                              agency.id,
                              agency.agencyName,
                              agency.region,
                              !agency.isActive
                            )
                          }
                        >
                          {agency.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="danger"
                          isLoading={isBusy}
                          aria-label={`Hapus ${agency.agencyName}`}
                          onClick={() =>
                            void handleDeleteAgency(
                              agency.id,
                              agency.agencyName
                            )
                          }
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          {/* Registered User Accounts */}
          <Card className="p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: 'Semua' },
                    { id: 'farmer', label: 'Petani' },
                    { id: 'admin', label: 'Dinas / PPL' },
                    { id: 'super_admin', label: 'Super Admin' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setRoleFilter(item.id)}
                    className={cn(
                      'rounded-full px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
                      roleFilter === item.id
                        ? 'bg-[#174C38] text-white'
                        : 'bg-[#F6F7F4] text-[#5E6D64] hover:text-[#18231D]'
                    )}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#718078]" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Cari nama atau wilayah..."
                  className="w-full rounded-xl border border-[#DCE5DF] bg-white py-2 pl-8 pr-3 text-xs text-[#18231D] focus:border-[#174C38] focus:outline-none"
                />
              </div>
            </div>
          </Card>

          <div className="space-y-2.5">
            {filteredUsers.map((account) => {
              const roleMeta = getRoleMeta(account.role);
              const isSelf = account.id === user?.id;
              const isBusy = busyUserId === account.id;
              const currentAssigned =
                account.assignedRegion ||
                account.defaultLocation ||
                ALL_REGIONS_LABEL;
              const regionInCatalog =
                currentAssigned === ALL_REGIONS_LABEL ||
                INDONESIA_AGRICULTURE_REGIONS.some(
                  (r) => r.label === currentAssigned
                );

              return (
                <Card key={account.id} className="p-4">
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-bold text-[#18231D]">
                          {account.fullName}
                        </p>
                        <Badge tone={roleMeta.tone}>{roleMeta.label}</Badge>
                        {account.role === 'admin' && (
                          <Badge tone="healthy">
                            Wilayah: {currentAssigned}
                          </Badge>
                        )}
                        {isSelf && <Badge tone="info">Akun Anda</Badge>}
                      </div>
                      <p className="mt-0.5 text-xs text-[#5E6D64]">
                        Domisili: {account.defaultLocation} · {account.farmCount}{' '}
                        kebun · {account.diagnosisCount} scan AI
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <select
                        aria-label={`Ubah peran ${account.fullName}`}
                        disabled={isSelf || isBusy}
                        value={account.role}
                        onChange={(e) => {
                          const nextRole = e.target.value as UserRole;
                          void handleRoleChange(
                            account.id,
                            account.fullName,
                            account.role,
                            nextRole,
                            nextRole === 'admin'
                              ? account.assignedRegion ||
                                  account.defaultLocation ||
                                  INDONESIA_AGRICULTURE_REGIONS[0]?.label
                              : null
                          );
                        }}
                        className="rounded-xl border border-[#DCE5DF] bg-white px-3 py-2 text-xs font-semibold text-[#18231D] focus:border-[#174C38] focus:outline-none disabled:opacity-60"
                      >
                        <option value="farmer">Petani</option>
                        <option value="admin">Dinas / PPL</option>
                        <option value="super_admin">Super Admin</option>
                      </select>

                      {account.role === 'admin' && (
                        <select
                          aria-label={`Wilayah kerja ${account.fullName}`}
                          disabled={isBusy}
                          value={currentAssigned}
                          onChange={(e) =>
                            void handleRoleChange(
                              account.id,
                              account.fullName,
                              account.role,
                              'admin',
                              e.target.value
                            )
                          }
                          className="rounded-xl border border-[#DCE5DF] bg-white px-3 py-2 text-xs font-medium text-[#174C38] focus:border-[#174C38] focus:outline-none disabled:opacity-60"
                        >
                          <option value={ALL_REGIONS_LABEL}>
                            {ALL_REGIONS_LABEL} (Nasional)
                          </option>
                          {!regionInCatalog && (
                            <option value={currentAssigned}>
                              {currentAssigned}
                            </option>
                          )}
                          {INDONESIA_AGRICULTURE_REGIONS.map((region) => (
                            <option key={region.id} value={region.label}>
                              {region.label}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== REGISTRI MODEL AI ==================== */}
      {bundle && section === 'models' && (
        <div className="space-y-3">
          {bundle.modelVersions.map((model) => (
            <Card key={model.id} className="p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-base font-bold text-[#18231D]">
                      {model.architecture} ({model.version})
                    </span>
                    {model.isActive ? (
                      <Badge tone="healthy">Aktif Produksi</Badge>
                    ) : (
                      <Badge tone="neutral">Arsip / Kandidat</Badge>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#5E6D64]">
                    <span>
                      Input:{' '}
                      <strong>
                        {model.inputSize}×{model.inputSize}
                      </strong>
                    </span>
                    {model.testAccuracy !== null && (
                      <span>
                        Test Accuracy:{' '}
                        <strong>
                          {(model.testAccuracy * 100).toFixed(2)}%
                        </strong>
                      </span>
                    )}
                    {model.macroF1 !== null && (
                      <span>
                        Macro-F1:{' '}
                        <strong>{(model.macroF1 * 100).toFixed(2)}%</strong>
                      </span>
                    )}
                    {model.modelSizeMb !== null && (
                      <span>
                        Ukuran: <strong>{model.modelSizeMb} MB</strong>
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {model.classes.map((cls) => (
                      <Badge key={cls} tone="neutral">
                        {cls}
                      </Badge>
                    ))}
                  </div>
                  {model.notes && (
                    <p className="pt-1 text-xs text-[#4E5E55]">{model.notes}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {!model.isActive && (
                    <Button
                      type="button"
                      size="sm"
                      isLoading={savingModel}
                      leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                      onClick={() => void handleActivateModel(model)}
                    >
                      Aktifkan
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    leftIcon={<Edit3 className="h-3.5 w-3.5" />}
                    onClick={() => {
                      setEditingModel(model);
                      setModelNotesDraft(model.notes ?? '');
                    }}
                  >
                    Edit Catatan
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* ==================== LOG AUDIT AKTIVITAS ==================== */}
      {bundle && section === 'audit' && (
        <div className="space-y-4">
          <Card className="p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: 'Semua' },
                    { id: 'role', label: 'Peran' },
                    { id: 'model', label: 'Model AI' },
                    { id: 'broadcast', label: 'Peringatan' },
                    { id: 'curation', label: 'Kurasi AI' },
                    { id: 'disease', label: 'Katalog' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setAuditFilter(item.id)}
                    className={cn(
                      'rounded-full px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
                      auditFilter === item.id
                        ? 'bg-[#174C38] text-white'
                        : 'bg-[#F6F7F4] text-[#5E6D64] hover:text-[#18231D]'
                    )}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <Button
                type="button"
                size="sm"
                variant="outline"
                leftIcon={<Download className="h-3.5 w-3.5" />}
                onClick={() => {
                  const n = exportAuditLogsCsv(filteredAuditLogs);
                  setFeedbackBanner({
                    type: 'success',
                    message: `${n} catatan audit berhasil diunduh (CSV).`,
                  });
                }}
              >
                Ekspor Audit CSV
              </Button>
            </div>
          </Card>

          {filteredAuditLogs.length === 0 ? (
            <Card className="p-8 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EAF4EE] text-[#174C38]">
                <ScrollText className="h-6 w-6" />
              </div>
              <h3 className="mt-3 font-display text-base font-bold text-[#18231D]">
                Belum Ada Catatan Audit
              </h3>
              <p className="mx-auto mt-1 max-w-md text-xs text-[#5E6D64]">
                Setiap aksi perubahan peran, pembaruan model AI, kurasi scan,
                edit katalog penyakit, dan penerbitan peringatan dini otomatis
                terekam di sini.
              </p>
            </Card>
          ) : (
            <div className="space-y-2.5">
              {filteredAuditLogs.map((log) => {
                const cat = getAuditCategoryMeta(log.category);
                const actorRoleMeta = getRoleMeta(log.actorRole);
                return (
                  <Card key={log.id} className="p-4">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge tone={cat.tone}>{cat.label}</Badge>
                          <span className="font-display text-sm font-bold text-[#18231D]">
                            {log.action}
                          </span>
                          <Badge tone={actorRoleMeta.tone}>
                            {actorRoleMeta.label}
                          </Badge>
                        </div>
                        <p className="text-xs text-[#5E6D64]">
                          Aktor: <strong>{log.actorName}</strong> · Target:{' '}
                          <strong>{log.targetLabel}</strong>
                          {log.details ? ` · ${log.details}` : ''}
                        </p>
                      </div>
                      <span className="shrink-0 text-[11px] text-[#718078]">
                        {formatIndonesianDate(log.createdAt)}
                      </span>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ==================== PROFIL & PENGATURAN SUPER ADMIN ==================== */}
      {section === 'settings' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="p-5 space-y-4">
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#174C38] text-[#B8E986]">
                <User className="h-6 w-6" />
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-base font-bold text-[#18231D] truncate">
                  {typeof user?.user_metadata?.full_name === 'string' &&
                  user.user_metadata.full_name.trim()
                    ? user.user_metadata.full_name.trim()
                    : 'Super Admin PANENPULSE'}
                </h2>
                <p className="text-xs text-[#5E6D64] truncate">
                  {user?.email ?? 'superadmin@panenpulse.id'}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-[#E6E8E3] bg-[#F6F7F4] p-3.5 space-y-1.5 text-xs">
              <p className="text-[#5E6D64]">
                Peran: <strong className="text-[#174C38]">Super Admin</strong>
              </p>
              <p className="text-[#5E6D64]">
                Hak Akses:{' '}
                <strong className="text-[#18231D]">
                  Tata Kelola Penuh (Nasional)
                </strong>
              </p>
              <p className="text-[#5E6D64]">
                Mode:{' '}
                <strong className="text-[#18231D]">
                  {isDemo
                    ? 'Demo Super Admin Lokal (Sandbox)'
                    : 'Produksi Supabase RLS + Realtime'}
                </strong>
              </p>
            </div>

            <Button
              type="button"
              variant="danger"
              size="sm"
              leftIcon={<LogOut className="h-4 w-4" />}
              onClick={async () => {
                await signOut();
                navigate('/super-admin/login', { replace: true });
              }}
            >
              Keluar dari Portal Super Admin
            </Button>
          </Card>

          <Card className="p-5 space-y-4">
            <div>
              <h2 className="font-display text-base font-bold text-[#18231D]">
                Tema Tampilan Portal Super Admin
              </h2>
              <p className="mt-0.5 text-xs text-[#5E6D64]">
                Pilih tema terang atau gelap (Forest Obsidian) sesuai kenyamanan
                Anda.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handleThemeChange('light')}
                className={cn(
                  'flex items-center justify-center gap-2 rounded-2xl border p-3.5 text-xs font-semibold transition-all cursor-pointer',
                  theme === 'light'
                    ? 'border-[#174C38] bg-[#EAF4EE] text-[#174C38]'
                    : 'border-[#DCE5DF] bg-[#F6F7F4] text-[#5E6D64]'
                )}
              >
                <Sun className="h-4 w-4" />
                <span>Tema Terang</span>
              </button>
              <button
                type="button"
                onClick={() => handleThemeChange('dark')}
                className={cn(
                  'flex items-center justify-center gap-2 rounded-2xl border p-3.5 text-xs font-semibold transition-all cursor-pointer',
                  theme === 'dark'
                    ? 'border-[#174C38] bg-[#174C38] text-[#B8E986]'
                    : 'border-[#DCE5DF] bg-[#F6F7F4] text-[#5E6D64]'
                )}
              >
                <Moon className="h-4 w-4" />
                <span>Tema Gelap</span>
              </button>
            </div>
          </Card>
        </div>
      )}

      {/* MODAL: Edit Model Notes */}
      <ResponsiveModal
        open={Boolean(editingModel)}
        onClose={() => setEditingModel(null)}
        title={
          editingModel
            ? `Catatan Rilis · ${editingModel.version}`
            : 'Catatan Model AI'
        }
      >
        {editingModel && (
          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#18231D]">
                Catatan Evaluasi &amp; Rilis Model
              </label>
              <textarea
                rows={4}
                value={modelNotesDraft}
                onChange={(e) => setModelNotesDraft(e.target.value)}
                className="w-full rounded-xl border border-[#DCE5DF] bg-white px-3 py-2 text-xs text-[#18231D] focus:border-[#174C38] focus:outline-none"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingModel(null)}
              >
                Batal
              </Button>
              <Button
                type="button"
                isLoading={savingModel}
                onClick={() => void handleSaveModelNotes()}
              >
                Simpan Catatan
              </Button>
            </div>
          </div>
        )}
      </ResponsiveModal>

      {/* MODAL: Add Regional Agricultural Agency */}
      <ResponsiveModal
        open={addAgencyOpen}
        onClose={() => setAddAgencyOpen(false)}
        title="Tambah Dinas / Badan Pertanian"
        subtitle="Daftarkan instansi Dinas Pertanian per kabupaten/wilayah kerja."
      >
        <form
          onSubmit={(e) => void handleCreateAgency(e)}
          className="space-y-3.5"
        >
          <Input
            label="Nama Instansi / Dinas"
            placeholder="Mis. Dinas Pertanian Kab. Banyumas"
            value={newAgencyName}
            onChange={(e) => setNewAgencyName(e.target.value)}
            required
          />
          <Input
            label="Email Resmi Dinas"
            type="email"
            placeholder="dinas.banyumas@panenpulse.id"
            value={newAgencyEmail}
            onChange={(e) => setNewAgencyEmail(e.target.value)}
            required
          />
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#18231D]">
              Wilayah Kerja
            </label>
            <select
              value={newAgencyRegion}
              onChange={(e) => setNewAgencyRegion(e.target.value)}
              className="w-full rounded-xl border border-[#DCE5DF] bg-white px-3 py-2.5 text-xs text-[#18231D] focus:border-[#174C38] focus:outline-none"
            >
              {INDONESIA_AGRICULTURE_REGIONS.map((region) => (
                <option key={region.id} value={region.label}>
                  {region.label}
                </option>
              ))}
              <option value={ALL_REGIONS_LABEL}>
                {ALL_REGIONS_LABEL} (Nasional / Pusat)
              </option>
              <option value="__custom__">Wilayah Lainnya (ketik manual)</option>
            </select>
          </div>
          {newAgencyRegion === '__custom__' && (
            <Input
              label="Ketik Nama Kabupaten / Kota & Provinsi"
              placeholder="Mis. Purbalingga, Jawa Tengah"
              value={newAgencyCustomRegion}
              onChange={(e) => setNewAgencyCustomRegion(e.target.value)}
              required
            />
          )}
          <p className="text-[11px] leading-relaxed text-[#5E6D64]">
            Ketika petugas Dinas mendaftar atau masuk dengan email resmi di
            atas, sistem otomatis mengarahkan mereka ke Portal Dinas khusus
            wilayah kerja tersebut.
          </p>
          <div className="flex justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              onClick={() => setAddAgencyOpen(false)}
            >
              Batal
            </Button>
            <Button type="submit" isLoading={savingAgency}>
              Simpan Unit Dinas
            </Button>
          </div>
        </form>
      </ResponsiveModal>

      {/* MODAL: Register New Model Version */}
      <ResponsiveModal
        open={addModelOpen}
        onClose={() => setAddModelOpen(false)}
        title="Daftarkan Versi Model AI Baru"
        subtitle="Catat hasil evaluasi resmi sebelum merilis artefak ONNX terbaru."
      >
        <form onSubmit={(e) => void handleRegisterModel(e)} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Versi Model"
              placeholder="Mis. v1.1.0"
              value={newModelVersion}
              onChange={(e) => setNewModelVersion(e.target.value)}
              required
            />
            <Input
              label="Arsitektur"
              value={newModelArch}
              onChange={(e) => setNewModelArch(e.target.value)}
              required
            />
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            <Input
              label="Akurasi (%)"
              type="number"
              step="0.01"
              placeholder="98.75"
              value={newModelAcc}
              onChange={(e) => setNewModelAcc(e.target.value)}
            />
            <Input
              label="Macro-F1 (%)"
              type="number"
              step="0.01"
              placeholder="98.70"
              value={newModelF1}
              onChange={(e) => setNewModelF1(e.target.value)}
            />
            <Input
              label="Ukuran (MB)"
              type="number"
              step="0.01"
              placeholder="5.85"
              value={newModelSize}
              onChange={(e) => setNewModelSize(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#18231D]">
              Catatan Evaluasi / Dataset
            </label>
            <textarea
              rows={3}
              value={newModelNotes}
              onChange={(e) => setNewModelNotes(e.target.value)}
              placeholder="Mis. Hasil fine-tuning tambahan sampel terkurasi PPL Lembang."
              className="w-full rounded-xl border border-[#DCE5DF] bg-white px-3 py-2 text-xs text-[#18231D] focus:border-[#174C38] focus:outline-none"
            />
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-[#4E5E55] cursor-pointer">
            <input
              type="checkbox"
              checked={newModelActive}
              onChange={(e) => setNewModelActive(e.target.checked)}
              className="h-4 w-4 rounded accent-[#174C38]"
            />
            <span>Langsung tetapkan sebagai versi aktif produksi</span>
          </label>
          <div className="flex justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              onClick={() => setAddModelOpen(false)}
            >
              Batal
            </Button>
            <Button type="submit" isLoading={savingModel}>
              Simpan Versi Model
            </Button>
          </div>
        </form>
      </ResponsiveModal>
    </div>
  );
}
