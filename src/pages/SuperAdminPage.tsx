import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowUpRight,
  BarChart3,
  Building2,
  CheckCircle2,
  Cpu,
  Edit3,
  Layers,
  Lock,
  LogOut,
  Map as MapIcon,
  MapPin,
  Moon,
  Plus,
  Radio,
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
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';

const RegionalFarmsMap3D = lazy(() =>
  import('@/components/admin/RegionalFarmsMap3D').then((m) => ({
    default: m.RegionalFarmsMap3D,
  }))
);
const SuperAdminAnalyticsView = lazy(() =>
  import('@/components/superadmin/SuperAdminAnalyticsView').then((m) => ({
    default: m.SuperAdminAnalyticsView,
  }))
);
import { SuperAdminSecurityHub } from '@/components/superadmin/SuperAdminSecurityHub';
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
  | 'map'
  | 'analytics'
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
  map: {
    title: 'Peta 3D Nasional',
    subtitle:
      'Pantau sebaran seluruh kebun tomat dan unit Dinas Pertanian di seluruh wilayah Indonesia dalam tampilan spasial 3D.',
  },
  analytics: {
    title: 'Statistik Pengunjung & Interaksi Website',
    subtitle:
      'Analisis trafik, halaman populer, klik CTA, Lorong 3D, dan konversi pengunjung publik PANENPULSE.',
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
    title: 'Monitoring Pengguna, Audit & Keamanan',
    subtitle:
      'Pantau status online berbasis heartbeat, distribusi role/wilayah, log audit sistem, dan pusat keamanan RLS.',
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
      return { label: 'Dinas / PPL', tone: 'healthy' };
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
      return { label: 'Model AI', tone: 'healthy' };
    case 'broadcast':
      return { label: 'Peringatan', tone: 'neutral' };
    case 'disease':
      return { label: 'Katalog', tone: 'neutral' };
    default:
      return { label: 'Kurasi AI', tone: 'healthy' };
  }
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'PA';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ''}${parts[1]![0] ?? ''}`.toUpperCase();
}

const ROLE_COLORS = {
  farmer: '#8EC99A',
  admin: '#1D9A5C',
  super_admin: '#174C38',
} as const;

const MONITORED_AUDIT_STREAMS = [
  {
    label: 'Perubahan Peran & Akses Portal',
    desc: 'Promosi / demosi akun & penetapan wilayah kerja Dinas',
    tone: 'forest' as BadgeTone,
  },
  {
    label: 'Aktivasi & Rilis Model AI ONNX',
    desc: 'Pendaftaran versi baru, catatan evaluasi & switch produksi',
    tone: 'healthy' as BadgeTone,
  },
  {
    label: 'Unit Dinas Pertanian Wilayah',
    desc: 'Penambahan, aktivasi, atau penghapusan instansi daerah',
    tone: 'healthy' as BadgeTone,
  },
  {
    label: 'Kurasi Scan & Peringatan Dini PPL',
    desc: 'Verifikasi sampel AI dan broadcast risiko penyakit kebun',
    tone: 'neutral' as BadgeTone,
  },
];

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

  const activeAgenciesCount = useMemo(
    () => (bundle ? bundle.agencies.filter((a) => a.isActive).length : 0),
    [bundle]
  );

  const roleChartData = useMemo(
    () =>
      [
        { name: 'Petani', value: roleCounts.farmer, color: ROLE_COLORS.farmer },
        { name: 'Dinas / PPL', value: roleCounts.admin, color: ROLE_COLORS.admin },
        {
          name: 'Super Admin',
          value: roleCounts.super_admin,
          color: ROLE_COLORS.super_admin,
        },
      ].filter((d) => d.value > 0),
    [roleCounts]
  );

  const activeAccuracyPct = useMemo(() => {
    if (!activeModel || activeModel.testAccuracy === null) return null;
    return Number((activeModel.testAccuracy * 100).toFixed(2));
  }, [activeModel]);

  const activeMacroF1Pct = useMemo(() => {
    if (!activeModel || activeModel.macroF1 === null) return null;
    return Number((activeModel.macroF1 * 100).toFixed(2));
  }, [activeModel]);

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
  const totalUsersSafe = Math.max(1, bundle?.users.length ?? 0);

  return (
    <div className="space-y-5 min-w-0">
      {/* Compact Executive Sub-Page Banner (hidden on Overview, 3D Map, and Analytics which has its own integrated header) */}
      {section !== 'overview' &&
        section !== 'map' &&
        section !== 'analytics' && (
          <section className="relative overflow-hidden rounded-[26px] bg-gradient-to-r from-[#0B291E] via-[#174C38] to-[#1D6A4A] p-5 sm:p-6 text-white shadow-[0_14px_34px_rgba(16,59,45,0.16)]">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-[#B8E986]/18 blur-3xl"
            />
            <div className="relative z-10 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-[#B8E986]/35 bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#B8E986]">
                  <ShieldCheck className="h-3 w-3 shrink-0" />
                  <span>Portal Super Admin · Tata Kelola Nasional</span>
                </div>
                <h1 className="mt-2 font-display text-xl sm:text-2xl font-bold tracking-tight text-white">
                  {meta.title}
                </h1>
                <p className="mt-1 max-w-2xl text-xs sm:text-sm text-white/80">
                  {meta.subtitle}
                </p>
              </div>

              {(section === 'users' || section === 'models') && (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {section === 'users' && (
                    <button
                      type="button"
                      onClick={() => setAddAgencyOpen(true)}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#B8E986] px-4 py-2.5 text-xs font-bold text-[#0F3527] shadow-sm transition-transform hover:brightness-105 active:scale-[0.98] cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Tambah Dinas Pertanian</span>
                    </button>
                  )}
                  {section === 'models' && (
                    <button
                      type="button"
                      onClick={() => setAddModelOpen(true)}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#B8E986] px-4 py-2.5 text-xs font-bold text-[#0F3527] shadow-sm transition-transform hover:brightness-105 active:scale-[0.98] cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Daftarkan Versi Model</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </section>
        )}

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

      {isLoading && !bundle && section !== 'settings' && section !== 'analytics' && (
        <div className="space-y-4">
          <Skeleton className="h-52 rounded-[28px]" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Skeleton className="h-32 rounded-3xl" />
            <Skeleton className="h-32 rounded-3xl" />
            <Skeleton className="h-32 rounded-3xl" />
            <Skeleton className="h-32 rounded-3xl" />
          </div>
          <Skeleton className="h-72 rounded-3xl" />
        </div>
      )}

      {/* ==================== ANALITIK WEBSITE PUBLIK ==================== */}
      {section === 'analytics' && (
        <Suspense
          fallback={
            <div className="space-y-4">
              <Skeleton className="h-36 rounded-[26px]" />
              <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                <Skeleton className="h-28 rounded-3xl" />
                <Skeleton className="h-28 rounded-3xl" />
                <Skeleton className="h-28 rounded-3xl" />
                <Skeleton className="h-28 rounded-3xl" />
              </div>
              <Skeleton className="h-72 rounded-3xl" />
            </div>
          }
        >
          <SuperAdminAnalyticsView />
        </Suspense>
      )}

      {/* ==================== PETA 3D NASIONAL (SELURUH INDONESIA) ==================== */}
      {bundle && section === 'map' && (
        <Suspense
          fallback={<Skeleton className="h-[580px] w-full rounded-[24px]" />}
        >
          <RegionalFarmsMap3D
            mode="national"
            farms={bundle.farms}
            agencies={bundle.agencies}
            regionScope="Seluruh Indonesia"
            onManageAgencies={() => navigate('/super-admin/users')}
          />
        </Suspense>
      )}

      {/* ==================== OVERVIEW SISTEM ==================== */}
      {bundle && section === 'overview' && (
        <div className="space-y-5">
          {/* Executive Super Admin Command Hero Banner */}
          <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#0A251B] via-[#144433] to-[#1D6D4C] p-5 sm:p-7 text-white shadow-[0_20px_44px_rgba(12,42,32,0.2)]">
            <img
              src="/images/tomato-greenhouse-hd.jpg"
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-[0.13] mix-blend-luminosity"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgba(184,233,134,0.14)_1px,transparent_1px)] [background-size:22px_22px] opacity-40"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-[#B8E986]/20 blur-3xl"
            />

            <div className="relative z-10 grid gap-5 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-8 space-y-3.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-2 rounded-full border border-[#B8E986]/35 bg-white/10 px-3 py-1 text-[11px] font-semibold tracking-wide text-[#B8E986] backdrop-blur-sm">
                    <span className="relative flex h-2 w-2">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#B8E986] opacity-75" />
                      <span className="relative inline-flex h-2 w-2 rounded-full bg-[#B8E986]" />
                    </span>
                    <span>
                      Pusat Komando Super Admin ·{' '}
                      {bundle.mode === 'demo'
                        ? 'Sandbox Demo'
                        : 'Supabase RLS Realtime'}
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/18 bg-white/8 px-2.5 py-1 text-[11px] font-medium text-white/85">
                    <Lock className="h-3 w-3 text-[#B8E986]" />
                    <span>3 Portal Terisolasi</span>
                  </span>
                </div>

                <div>
                  <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
                    Overview Tata Kelola Sistem
                  </h1>
                  <p className="mt-1.5 max-w-2xl text-xs sm:text-sm leading-relaxed text-white/82">
                    Kendalikan distribusi peran nasional, cakupan unit Dinas
                    Pertanian per kabupaten, versi model AI ONNX on-device,
                    serta jejak audit keamanan PANENPULSE secara terpusat.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setAddAgencyOpen(true)}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#B8E986] px-4 py-2.5 text-xs font-bold text-[#0F3527] shadow-sm transition-transform hover:brightness-105 active:scale-[0.98] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Tambah Dinas Pertanian</span>
                  </button>
                  <Link
                    to="/super-admin/map"
                    className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/12 px-4 py-2.5 text-xs font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20"
                  >
                    <MapIcon className="h-3.5 w-3.5 text-[#B8E986]" />
                    <span>Peta 3D Indonesia</span>
                  </Link>
                  <Link
                    to="/super-admin/analytics"
                    className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/8 px-3.5 py-2.5 text-xs font-semibold text-white/90 transition-colors hover:bg-white/18"
                  >
                    <BarChart3 className="h-3.5 w-3.5 text-[#B8E986]" />
                    <span>Analitik Website</span>
                  </Link>
                  <Link
                    to="/super-admin/models"
                    className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/8 px-3.5 py-2.5 text-xs font-semibold text-white/90 transition-colors hover:bg-white/18"
                  >
                    <Cpu className="h-3.5 w-3.5 text-[#B8E986]" />
                    <span>Registri Model AI</span>
                  </Link>
                </div>
              </div>

              {/* Frosted Glass AI Engine & Ecosystem Health Telemetry Card */}
              <div className="lg:col-span-4">
                <div className="rounded-2xl border border-white/18 bg-white/10 p-4 backdrop-blur-md">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#B8E986]">
                        Model AI Produksi
                      </p>
                      <p className="mt-1 font-display text-3xl font-extrabold tabular-nums text-white">
                        {activeAccuracyPct !== null
                          ? `${activeAccuracyPct}%`
                          : activeModel?.version ?? '—'}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-white/78">
                        {activeModel
                          ? `${activeModel.version} · ${activeModel.architecture}`
                          : 'Belum ada model aktif'}
                      </p>
                    </div>
                    <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
                      <svg className="h-16 w-16 -rotate-90" viewBox="0 0 64 64">
                        <circle
                          cx="32"
                          cy="32"
                          r="26"
                          fill="none"
                          stroke="rgba(255,255,255,0.18)"
                          strokeWidth="6"
                        />
                        <circle
                          cx="32"
                          cy="32"
                          r="26"
                          fill="none"
                          stroke="#B8E986"
                          strokeWidth="6"
                          strokeLinecap="round"
                          strokeDasharray={163.36}
                          strokeDashoffset={
                            163.36 -
                            (163.36 * (activeAccuracyPct ?? 0)) / 100
                          }
                        />
                      </svg>
                      <Cpu className="absolute h-5 w-5 text-[#B8E986]" />
                    </div>
                  </div>

                  <div className="mt-3.5 grid grid-cols-3 gap-2 border-t border-white/15 pt-3 text-center">
                    <div>
                      <p className="font-display text-sm font-bold tabular-nums text-white">
                        {activeAgenciesCount}
                      </p>
                      <p className="text-[10px] text-white/70">Dinas Aktif</p>
                    </div>
                    <div>
                      <p className="font-display text-sm font-bold tabular-nums text-[#B8E986]">
                        {bundle.totalFarms}
                      </p>
                      <p className="text-[10px] text-white/70">Kebun</p>
                    </div>
                    <div>
                      <p className="font-display text-sm font-bold tabular-nums text-white">
                        {bundle.totalDiagnoses}
                      </p>
                      <p className="text-[10px] text-white/70">Scan AI</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Interactive Cohesive Botanical Bento KPI Strip */}
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <Link to="/super-admin/users" className="group block">
              <Card className="h-full p-4 sm:p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#174C38]/35 hover:shadow-[0_12px_28px_rgba(23,76,56,0.08)]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#5E6D64]">
                    Total Akun Sistem
                  </span>
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#EAF4EE] text-[#174C38]">
                    <Users className="h-4.5 w-4.5" />
                  </div>
                </div>
                <div className="mt-3 flex items-end justify-between">
                  <p className="font-display text-3xl font-bold tabular-nums text-[#18231D]">
                    {bundle.users.length}
                  </p>
                  <ArrowUpRight className="h-4 w-4 text-[#8A9991] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#174C38]" />
                </div>
                {/* Tonal green segmented role proportion bar */}
                <div className="mt-2.5 flex h-1.5 w-full overflow-hidden rounded-full bg-[#EAECE7]">
                  <div
                    style={{
                      width: `${(roleCounts.farmer / totalUsersSafe) * 100}%`,
                    }}
                    className="bg-[#8EC99A]"
                  />
                  <div
                    style={{
                      width: `${(roleCounts.admin / totalUsersSafe) * 100}%`,
                    }}
                    className="bg-[#1D9A5C]"
                  />
                  <div
                    style={{
                      width: `${(roleCounts.super_admin / totalUsersSafe) * 100}%`,
                    }}
                    className="bg-[#174C38]"
                  />
                </div>
                <p className="mt-2 text-[11px] text-[#5E6D64]">
                  {roleCounts.farmer} petani · {roleCounts.admin} Dinas ·{' '}
                  {roleCounts.super_admin} super admin
                </p>
              </Card>
            </Link>

            <Link to="/super-admin/users" className="group block">
              <Card className="h-full p-4 sm:p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#174C38]/35 hover:shadow-[0_12px_28px_rgba(23,76,56,0.08)]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#5E6D64]">
                    Unit Dinas Wilayah
                  </span>
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#EAF4EE] text-[#174C38]">
                    <Building2 className="h-4.5 w-4.5" />
                  </div>
                </div>
                <div className="mt-3 flex items-end justify-between">
                  <p className="font-display text-3xl font-bold tabular-nums text-[#18231D]">
                    {activeAgenciesCount}
                    <span className="ml-1 text-sm font-semibold text-[#718078]">
                      / {bundle.agencies.length}
                    </span>
                  </p>
                  <ArrowUpRight className="h-4 w-4 text-[#8A9991] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#174C38]" />
                </div>
                <p className="mt-2.5 truncate text-[11px] text-[#5E6D64]">
                  {bundle.agencies.length > 0
                    ? bundle.agencies
                        .slice(0, 2)
                        .map((a) => a.region.split(',')[0])
                        .join(' · ')
                    : 'Belum ada unit wilayah'}
                </p>
              </Card>
            </Link>

            <Link to="/super-admin/models" className="group block">
              <Card className="h-full p-4 sm:p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#174C38]/35 hover:shadow-[0_12px_28px_rgba(23,76,56,0.08)]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#5E6D64]">
                    Model AI Aktif
                  </span>
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#EAF4EE] text-[#174C38]">
                    <Cpu className="h-4.5 w-4.5" />
                  </div>
                </div>
                <div className="mt-3 flex items-end justify-between">
                  <p className="font-display text-3xl font-bold tabular-nums text-[#18231D]">
                    {activeModel?.version ?? '-'}
                  </p>
                  <ArrowUpRight className="h-4 w-4 text-[#8A9991] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#174C38]" />
                </div>
                <p className="mt-2.5 text-[11px] text-[#5E6D64]">
                  {activeAccuracyPct !== null && activeModel
                    ? `Akurasi ${activeAccuracyPct}% · ${activeModel.modelSizeMb ?? '-'} MB ONNX`
                    : activeModel?.architecture ?? 'Belum terdaftar'}
                </p>
              </Card>
            </Link>

            <Link to="/super-admin/audit" className="group block">
              <Card className="h-full p-4 sm:p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#174C38]/35 hover:shadow-[0_12px_28px_rgba(23,76,56,0.08)]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#5E6D64]">
                    Ekosistem &amp; Audit
                  </span>
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#EAF4EE] text-[#174C38]">
                    <Activity className="h-4.5 w-4.5" />
                  </div>
                </div>
                <div className="mt-3 flex items-end justify-between">
                  <p className="font-display text-3xl font-bold tabular-nums text-[#18231D]">
                    {bundle.auditLogs.length}
                    <span className="ml-1.5 text-xs font-semibold text-[#718078]">
                      log
                    </span>
                  </p>
                  <ArrowUpRight className="h-4 w-4 text-[#8A9991] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#174C38]" />
                </div>
                <p className="mt-2.5 text-[11px] text-[#5E6D64]">
                  {bundle.totalFarms} kebun · {bundle.totalDiagnoses} scan ·{' '}
                  {bundle.activeBroadcastsCount} peringatan
                </p>
              </Card>
            </Link>
          </div>

          {/* 12-Column Visual Analytics & Governance Bento Grid */}
          <div className="grid gap-5 lg:grid-cols-12">
            {/* LEFT 7 COLS: Role Distribution + RLS Portal Matrix + Regional Dinas Coverage */}
            <div className="lg:col-span-7 space-y-5">
              {/* Role Distribution Donut + 3-Portal Isolation Matrix */}
              <Card className="p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF4EE] text-[#174C38]">
                      <ShieldCheck className="h-4.5 w-4.5" />
                    </div>
                    <div>
                      <h2 className="font-display text-sm sm:text-base font-bold text-[#18231D]">
                        Distribusi Peran &amp; Matriks Isolasi 3 Portal
                      </h2>
                      <p className="text-[11px] text-[#5E6D64]">
                        Pemisahan hak akses ketat berbasis Row-Level Security
                        (RLS)
                      </p>
                    </div>
                  </div>
                  <Link
                    to="/super-admin/users"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#174C38] hover:underline"
                  >
                    <span>Atur Peran</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                <div className="grid gap-4 sm:grid-cols-12 sm:items-center">
                  {/* Interactive Donut Chart */}
                  <div className="sm:col-span-4 flex flex-col items-center justify-center rounded-2xl border border-[#E6E8E3] bg-[#F6F7F4] p-3.5">
                    <div className="relative h-36 w-36">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={roleChartData}
                            dataKey="value"
                            nameKey="name"
                            innerRadius={44}
                            outerRadius={62}
                            paddingAngle={4}
                            strokeWidth={0}
                          >
                            {roleChartData.map((entry) => (
                              <Cell key={entry.name} fill={entry.color} />
                            ))}
                          </Pie>
                          <Tooltip
                            formatter={(val) => [`${String(val)} akun`, 'Jumlah']}
                            contentStyle={{
                              borderRadius: 12,
                              border: '1px solid #DCE5DF',
                              fontSize: 12,
                            }}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                        <span className="font-display text-xl font-extrabold tabular-nums text-[#18231D]">
                          {bundle.users.length}
                        </span>
                        <span className="text-[10px] font-semibold text-[#5E6D64]">
                          Akun
                        </span>
                      </div>
                    </div>
                    <div className="mt-2 flex flex-wrap justify-center gap-x-3 gap-y-1 text-[10px] font-semibold text-[#5E6D64]">
                      <span className="inline-flex items-center gap-1">
                        <span className="h-2 w-2 rounded-full bg-[#8EC99A]" />
                        Petani
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="h-2 w-2 rounded-full bg-[#1D9A5C]" />
                        Dinas
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="h-2 w-2 rounded-full bg-[#174C38]" />
                        Super
                      </span>
                    </div>
                  </div>

                  {/* 3 Isolated Portals Stack (Unified Forest Tonal Hierarchy) */}
                  <div className="sm:col-span-8 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#E6E8E3] border-l-4 border-l-[#8EC99A] bg-[#F6F7F4] px-3.5 py-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#EAF4EE] text-[#174C38]">
                          <Sprout className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-[#18231D] truncate">
                            Portal Petani{' '}
                            <code className="rounded bg-white px-1.5 py-0.5 text-[10px] text-[#174C38]">
                              /dashboard
                            </code>
                          </p>
                          <p className="truncate text-[11px] text-[#5E6D64]">
                            Kebun 3D, AI Diagnosis, Cuaca, Riwayat
                          </p>
                        </div>
                      </div>
                      <Badge tone="neutral">{roleCounts.farmer} akun</Badge>
                    </div>

                    <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#E6E8E3] border-l-4 border-l-[#1D9A5C] bg-[#F6F7F4] px-3.5 py-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#EAF4EE] text-[#174C38]">
                          <Building2 className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-[#18231D] truncate">
                            Portal Dinas / PPL{' '}
                            <code className="rounded bg-white px-1.5 py-0.5 text-[10px] text-[#174C38]">
                              /admin
                            </code>
                          </p>
                          <p className="truncate text-[11px] text-[#5E6D64]">
                            Peta 3D Wilayah, Kurasi AI, Peringatan Dini
                          </p>
                        </div>
                      </div>
                      <Badge tone="healthy">{roleCounts.admin} akun</Badge>
                    </div>

                    <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#E6E8E3] border-l-4 border-l-[#174C38] bg-[#F6F7F4] px-3.5 py-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#174C38] text-[#B8E986]">
                          <ShieldCheck className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-[#18231D] truncate">
                            Portal Super Admin{' '}
                            <code className="rounded bg-white px-1.5 py-0.5 text-[10px] text-[#174C38]">
                              /super-admin
                            </code>
                          </p>
                          <p className="truncate text-[11px] text-[#5E6D64]">
                            Hak Akses Nasional, Registri Model, Audit Log
                          </p>
                        </div>
                      </div>
                      <Badge tone="forest">
                        {roleCounts.super_admin} akun
                      </Badge>
                    </div>
                  </div>
                </div>
              </Card>

              {/* Regional Dinas Pertanian Coverage Directory right on Overview */}
              <Card className="p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF4EE] text-[#174C38]">
                      <Building2 className="h-4.5 w-4.5" />
                    </div>
                    <div>
                      <h2 className="font-display text-sm sm:text-base font-bold text-[#18231D]">
                        Cakupan Unit Dinas Pertanian Wilayah
                      </h2>
                      <p className="text-[11px] text-[#5E6D64]">
                        {activeAgenciesCount} instansi daerah aktif dengan
                        isolasi wilayah otomatis
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      leftIcon={<Plus className="h-3.5 w-3.5" />}
                      onClick={() => setAddAgencyOpen(true)}
                    >
                      Tambah Unit
                    </Button>
                  </div>
                </div>

                {bundle.agencies.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[#DCE5DF] bg-[#F6F7F4] p-5 text-center text-xs text-[#5E6D64]">
                    Belum ada unit Dinas Pertanian terdaftar. Klik{' '}
                    <strong>Tambah Unit</strong> untuk mendaftarkan wilayah
                    kerja kabupaten/kota baru.
                  </div>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {bundle.agencies.slice(0, 4).map((agency) => (
                      <div
                        key={agency.id}
                        className="rounded-2xl border border-[#E6E8E3] bg-[#F6F7F4] p-3.5 space-y-2 transition-colors hover:border-[#174C38]/30"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-display text-xs sm:text-sm font-bold text-[#18231D] leading-snug">
                            {agency.agencyName}
                          </p>
                          <Badge tone={agency.isActive ? 'healthy' : 'neutral'}>
                            {agency.isActive ? 'Aktif' : 'Nonaktif'}
                          </Badge>
                        </div>
                        <p className="flex items-center gap-1.5 text-xs font-semibold text-[#174C38]">
                          <MapPin className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{agency.region}</span>
                        </p>
                        <p className="truncate text-[11px] text-[#5E6D64]">
                          <code>{agency.officialEmail}</code>
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>

            {/* RIGHT 5 COLS: Active ONNX AI Model Profile + Live Audit Timeline */}
            <div className="lg:col-span-5 space-y-5">
              {/* Active AI Model Telemetry & 6-Class Readiness */}
              <Card className="p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF4EE] text-[#174C38]">
                      <Layers className="h-4.5 w-4.5" />
                    </div>
                    <div>
                      <h2 className="font-display text-sm sm:text-base font-bold text-[#18231D]">
                        Profil Mesin AI On-Device
                      </h2>
                      <p className="text-[11px] text-[#5E6D64]">
                        Inferensi lokal ONNX WebGPU / WASM tanpa server
                      </p>
                    </div>
                  </div>
                  <Link
                    to="/super-admin/models"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#174C38] hover:underline"
                  >
                    <span>Detail</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                {activeModel ? (
                  <div className="space-y-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#DCE5DF] bg-[#F6F7F4] px-3.5 py-2.5">
                      <div>
                        <p className="font-display text-sm font-bold text-[#18231D]">
                          {activeModel.architecture}{' '}
                          <span className="text-[#174C38]">
                            ({activeModel.version})
                          </span>
                        </p>
                        <p className="text-[11px] text-[#5E6D64]">
                          Input {activeModel.inputSize}×{activeModel.inputSize}{' '}
                          px · {activeModel.classes.length} kelas daun
                        </p>
                      </div>
                      <Badge tone="healthy">Aktif Produksi</Badge>
                    </div>

                    {/* Visual Model Quality Bars (Unified Forest Emerald Tones) */}
                    <div className="space-y-2.5">
                      <div>
                        <div className="mb-1 flex items-center justify-between text-xs">
                          <span className="font-medium text-[#5E6D64]">
                            Test Accuracy
                          </span>
                          <span className="font-bold tabular-nums text-[#174C38]">
                            {activeAccuracyPct !== null
                              ? `${activeAccuracyPct}%`
                              : '—'}
                          </span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-[#EAECE7]">
                          <div
                            style={{ width: `${activeAccuracyPct ?? 0}%` }}
                            className="h-full rounded-full bg-gradient-to-r from-[#174C38] to-[#1D9A5C]"
                          />
                        </div>
                      </div>

                      {activeMacroF1Pct !== null && (
                        <div>
                          <div className="mb-1 flex items-center justify-between text-xs">
                            <span className="font-medium text-[#5E6D64]">
                              Macro-F1 Score
                            </span>
                            <span className="font-bold tabular-nums text-[#174C38]">
                              {activeMacroF1Pct}%
                            </span>
                          </div>
                          <div className="h-2 overflow-hidden rounded-full bg-[#EAECE7]">
                            <div
                              style={{ width: `${activeMacroF1Pct}%` }}
                              className="h-full rounded-full bg-gradient-to-r from-[#174C38] to-[#34A86B]"
                            />
                          </div>
                        </div>
                      )}

                      {activeModel.modelSizeMb !== null && (
                        <div>
                          <div className="mb-1 flex items-center justify-between text-xs">
                            <span className="font-medium text-[#5E6D64]">
                              Efisiensi Ukuran Edge (Target &lt; 15 MB)
                            </span>
                            <span className="font-bold tabular-nums text-[#174C38]">
                              {activeModel.modelSizeMb} MB
                            </span>
                          </div>
                          <div className="h-2 overflow-hidden rounded-full bg-[#EAECE7]">
                            <div
                              style={{
                                width: `${Math.min(100, (activeModel.modelSizeMb / 15) * 100)}%`,
                              }}
                              className="h-full rounded-full bg-gradient-to-r from-[#1D9A5C] to-[#8EC99A]"
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    <div>
                      <p className="mb-1.5 text-[11px] font-semibold text-[#5E6D64]">
                        Cakupan 6 Kelas Deteksi:
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {activeModel.classes.map((cls) => (
                          <span
                            key={cls}
                            className={cn(
                              'rounded-full border px-2.5 py-0.5 text-[11px] font-semibold',
                              cls === 'Healthy'
                                ? 'border-[#CBEAD7] bg-[#E6F5EC] text-[#174C38]'
                                : 'border-[#E6E8E3] bg-[#F6F7F4] text-[#4E5E55]'
                            )}
                          >
                            {cls}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-[#5E6D64]">
                    Belum ada versi model AI terdaftar di registri.
                  </p>
                )}
              </Card>

              {/* Live Audit Activity Timeline / Watcher */}
              <Card className="p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF4EE] text-[#174C38]">
                      <ScrollText className="h-4.5 w-4.5" />
                    </div>
                    <div>
                      <h2 className="font-display text-sm sm:text-base font-bold text-[#18231D]">
                        Aktivitas Audit Terbaru
                      </h2>
                      <p className="text-[11px] text-[#5E6D64]">
                        Pencatatan otomatis mutasi peran, model &amp; kurasi
                      </p>
                    </div>
                  </div>
                  <Link
                    to="/super-admin/audit"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#174C38] hover:underline"
                  >
                    <span>Lihat Semua</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                {bundle.auditLogs.length === 0 ? (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between rounded-2xl border border-[#CBEAD7] bg-[#EFF8F2] px-3.5 py-2.5 text-xs">
                      <span className="inline-flex items-center gap-2 font-semibold text-[#174C38]">
                        <Radio className="h-3.5 w-3.5 animate-pulse text-[#1D9A5C]" />
                        <span>Sensor Audit Aktif · Menunggu Aksi</span>
                      </span>
                      <Badge tone="healthy">Siaga</Badge>
                    </div>
                    <div className="space-y-2">
                      {MONITORED_AUDIT_STREAMS.map((stream) => (
                        <div
                          key={stream.label}
                          className="flex items-start justify-between gap-2.5 rounded-2xl border border-[#E6E8E3] bg-[#F6F7F4] px-3.5 py-2.5"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#18231D]">
                              {stream.label}
                            </p>
                            <p className="text-[11px] text-[#5E6D64]">
                              {stream.desc}
                            </p>
                          </div>
                          <Badge tone={stream.tone}>Dipantau</Badge>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="relative space-y-3 pl-4 before:absolute before:left-[5px] before:top-2 before:bottom-2 before:w-[2px] before:bg-[#E2E8DF]">
                    {bundle.auditLogs.slice(0, 5).map((log) => {
                      const cat = getAuditCategoryMeta(log.category);
                      return (
                        <div key={log.id} className="relative">
                          <span className="absolute -left-4 top-3 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#174C38] shadow-xs" />
                          <div className="flex items-start justify-between gap-2 rounded-2xl border border-[#E6E8E3] bg-[#F6F7F4] px-3.5 py-2.5 text-xs">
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
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>
            </div>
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
                <Card
                  key={account.id}
                  className="p-4 transition-colors hover:border-[#174C38]/30"
                >
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={cn(
                          'flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl font-display text-xs font-bold',
                          account.role === 'super_admin'
                            ? 'bg-[#174C38] text-[#B8E986]'
                            : account.role === 'admin'
                              ? 'bg-[#EAF4EE] text-[#174C38]'
                              : 'bg-[#F0F2EE] text-[#4E5E55]'
                        )}
                      >
                        {getInitials(account.fullName)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate text-sm font-bold text-[#18231D]">
                            {account.fullName}
                          </p>
                          <Badge tone={roleMeta.tone}>{roleMeta.label}</Badge>
                          {account.role === 'admin' && (
                            <Badge tone="neutral">
                              Wilayah: {currentAssigned}
                            </Badge>
                          )}
                          {isSelf && <Badge tone="healthy">Akun Anda</Badge>}
                        </div>
                        <p className="mt-0.5 text-xs text-[#5E6D64]">
                          Domisili: {account.defaultLocation} ·{' '}
                          {account.farmCount} kebun · {account.diagnosisCount}{' '}
                          scan AI
                        </p>
                      </div>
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
        <div className="space-y-3.5">
          {bundle.modelVersions.map((model) => (
            <Card
              key={model.id}
              className={cn(
                'p-5 transition-all',
                model.isActive &&
                  'border-[#174C38]/40 ring-1 ring-[#174C38]/15'
              )}
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-3 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <div
                      className={cn(
                        'flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl',
                        model.isActive
                          ? 'bg-[#174C38] text-[#B8E986]'
                          : 'bg-[#EAF4EE] text-[#174C38]'
                      )}
                    >
                      <Cpu className="h-5 w-5" />
                    </div>
                    <div>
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
                      <p className="text-[11px] text-[#5E6D64]">
                        Input {model.inputSize}×{model.inputSize} px ·{' '}
                        {model.classes.length} kelas klasifikasi
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {model.testAccuracy !== null && (
                      <div className="rounded-2xl border border-[#E6E8E3] bg-[#F6F7F4] px-3 py-2">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-[#718078]">
                          Test Accuracy
                        </p>
                        <p className="mt-0.5 font-display text-base font-bold tabular-nums text-[#174C38]">
                          {(model.testAccuracy * 100).toFixed(2)}%
                        </p>
                      </div>
                    )}
                    {model.macroF1 !== null && (
                      <div className="rounded-2xl border border-[#E6E8E3] bg-[#F6F7F4] px-3 py-2">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-[#718078]">
                          Macro-F1
                        </p>
                        <p className="mt-0.5 font-display text-base font-bold tabular-nums text-[#174C38]">
                          {(model.macroF1 * 100).toFixed(2)}%
                        </p>
                      </div>
                    )}
                    {model.modelSizeMb !== null && (
                      <div className="rounded-2xl border border-[#E6E8E3] bg-[#F6F7F4] px-3 py-2">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-[#718078]">
                          Ukuran ONNX
                        </p>
                        <p className="mt-0.5 font-display text-base font-bold tabular-nums text-[#18231D]">
                          {model.modelSizeMb} MB
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {model.classes.map((cls) => (
                      <Badge
                        key={cls}
                        tone={cls === 'Healthy' ? 'healthy' : 'neutral'}
                      >
                        {cls}
                      </Badge>
                    ))}
                  </div>
                  {model.notes && (
                    <p className="text-xs leading-relaxed text-[#4E5E55]">
                      {model.notes}
                    </p>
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

      {/* ==================== MONITORING PENGGUNA, AUDIT TRAIL & SECURITY CENTER ==================== */}
      {bundle && section === 'audit' && (
        <SuperAdminSecurityHub
          users={bundle.users}
          agencies={bundle.agencies}
          auditLogs={bundle.auditLogs}
          onRefreshCore={loadData}
          onFeedback={setFeedbackBanner}
        />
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
