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
  CheckCircle2,
  ClipboardCheck,
  Download,
  Droplets,
  Edit3,
  FileJson,
  FileSpreadsheet,
  FileText,
  Leaf,
  LogOut,
  Map as MapIcon,
  MapPin,
  Megaphone,
  Moon,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sprout,
  Sun,
  Thermometer,
  Trash2,
  User,
  XCircle,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Alert } from '@/components/ui/Alert';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { ResponsiveModal } from '@/components/ui/ResponsiveModal';
import { Skeleton } from '@/components/ui/Skeleton';
import { DISEASE_GUIDES } from '@/data/diseases';
import { ALL_REGIONS_LABEL } from '@/data/regions';
import { useAuth } from '@/hooks/useAuth';
import { setDemoAdminRegion } from '@/services/demoAccountService';
import { listDemoAgencies } from '@/services/superAdminService';
import {
  createBroadcastAlert,
  deleteBroadcastAlert,
  exportCuratedDatasetCsv,
  exportCuratedDatasetJson,
  exportFarmsDirectoryCsv,
  fetchAdminDashboardData,
  printAdminMonitoringReportPdf,
  saveRecommendationEntry,
  submitDiagnosisReview,
  subscribeAdminRealtime,
  toggleBroadcastAlert,
  type AdminDashboardBundle,
} from '@/services/adminService';
import {
  loadUserPreferences,
  saveUserPreferences,
  type DashboardTheme,
} from '@/services/userPreferences';
import {
  TOMATO_DISEASE_CLASSES,
  type AdminBroadcastSeverity,
  type AdminDiagnosisReviewItem,
  type AdminFarmDirectoryItem,
  type AdminReviewStatus,
  type SupabaseRecommendation,
  type TomatoDiseaseClass,
} from '@/types/domain';
import {
  cn,
  formatConfidencePercent,
  formatIndonesianDate,
} from '@/lib/utils';

const RegionalFarmsMap3D = lazy(() =>
  import('@/components/admin/RegionalFarmsMap3D').then((m) => ({
    default: m.RegionalFarmsMap3D,
  }))
);

export type AdminSection =
  | 'overview'
  | 'map'
  | 'farms'
  | 'curation'
  | 'alerts'
  | 'diseases'
  | 'reports'
  | 'settings';

const SECTION_META: Record<
  AdminSection,
  { title: string; subtitle: string }
> = {
  overview: {
    title: 'Overview Global',
    subtitle:
      'Ringkasan ekosistem kebun, distribusi penyakit daun, tren pemindaian, dan status kurasi AI secara real-time.',
  },
  map: {
    title: 'Peta 3D Wilayah Kebun',
    subtitle:
      'Visualisasi spasial 3D sebaran kebun tomat dalam wilayah kerja Dinas Pertanian beserta status risiko penyakit secara real-time.',
  },
  farms: {
    title: 'Data Kebun & Wilayah',
    subtitle:
      'Pantau seluruh kebun terdaftar lintas petani, tingkat risiko penyakit, dan kondisi cuaca terkini untuk prioritas PPL.',
  },
  curation: {
    title: 'Kurasi Scan AI',
    subtitle:
      'Validasi Human-in-the-Loop hasil pemindaian petani untuk menjaga kualitas dataset pelatihan ulang.',
  },
  alerts: {
    title: 'Peringatan Dini & Broadcast',
    subtitle:
      'Terbitkan peringatan wabah atau cuaca ekstrem yang langsung muncul secara real-time di Dashboard Petani.',
  },
  diseases: {
    title: 'Katalog Penyakit',
    subtitle:
      'Kelola panduan gejala, langkah pencegahan, penanganan awal, dan referensi agronomi 6 kelas daun tomat.',
  },
  reports: {
    title: 'Laporan & Ekspor Dataset',
    subtitle:
      'Unduh dataset hasil kurasi AI (CSV/JSON) untuk retraining model dan rekap monitoring ekosistem (CSV/PDF A4).',
  },
  settings: {
    title: 'Profil & Pengaturan Dinas / PPL',
    subtitle:
      'Informasi profil petugas Dinas Pertanian & PPL, wilayah kerja aktif, tema tampilan portal, dan kontrol sesi.',
  },
};

function getReviewStatusMeta(status: AdminReviewStatus): {
  label: string;
  tone: BadgeTone;
} {
  switch (status) {
    case 'approved':
      return { label: 'Disetujui', tone: 'healthy' };
    case 'corrected':
      return { label: 'Dikoreksi', tone: 'warning' };
    case 'rejected':
      return { label: 'Ditolak', tone: 'danger' };
    default:
      return { label: 'Menunggu', tone: 'neutral' };
  }
}

function getFarmRiskMeta(risk: AdminFarmDirectoryItem['riskLevel']): {
  label: string;
  tone: BadgeTone;
} {
  switch (risk) {
    case 'kritis':
      return { label: 'Kritis', tone: 'danger' };
    case 'waspada':
      return { label: 'Waspada', tone: 'warning' };
    case 'sehat':
      return { label: 'Sehat', tone: 'healthy' };
    default:
      return { label: 'Belum Dipindai', tone: 'neutral' };
  }
}

function getSeverityMeta(severity: AdminBroadcastSeverity): {
  label: string;
  tone: BadgeTone;
} {
  switch (severity) {
    case 'danger':
      return { label: 'Kritis', tone: 'danger' };
    case 'warning':
      return { label: 'Waspada', tone: 'warning' };
    default:
      return { label: 'Info', tone: 'info' };
  }
}

export function AdminAccessGate() {
  const { user, userRole, isDemo, signInAsDemoAdmin, signOut } = useAuth();
  const navigate = useNavigate();

  const homeTarget = userRole === 'super_admin' ? '/super-admin' : '/dashboard';
  const homeLabel =
    userRole === 'super_admin'
      ? 'Kembali ke Portal Super Admin'
      : 'Kembali ke Dashboard Petani';

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F3F4F1] p-4">
      <Card className="w-full max-w-md p-6 sm:p-8 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EAF4EE] text-[#174C38]">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <h1 className="mt-4 font-display text-xl font-bold text-[#18231D]">
          {!user
            ? 'Portal Dinas / Badan Pertanian'
            : 'Akses Ditolak (Khusus Dinas / PPL)'}
        </h1>
        <p className="mx-auto mt-2 text-xs sm:text-sm leading-relaxed text-[#5E6D64]">
          {!user
            ? 'Portal Dinas Pertanian & PPL PANENPULSE terpisah dari Portal Petani dan Super Admin. Masuk untuk memantau kebun wilayah, mengkurasi scan AI, dan menerbitkan peringatan dini.'
            : 'Akun Anda saat ini berada pada portal peran lain. Hak akses Portal Petani, Dinas/PPL, dan Super Admin dipisahkan secara ketat.'}
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          {!user ? (
            <>
              <Button
                type="button"
                className="w-full"
                onClick={() => navigate('/admin/login')}
              >
                Masuk Akun Dinas / PPL
              </Button>
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={() => {
                  signInAsDemoAdmin();
                  navigate('/admin', { replace: true });
                }}
              >
                Masuk Demo Dinas / PPL (1-Klik)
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
                    signInAsDemoAdmin();
                    navigate('/admin', { replace: true });
                  }}
                >
                  Beralih ke Demo Dinas / PPL
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={async () => {
                    await signOut();
                    navigate('/admin/login', { replace: true });
                  }}
                >
                  Keluar &amp; Login Akun Dinas / PPL
                </Button>
              )}
            </>
          )}
        </div>
      </Card>
    </div>
  );
}

export function AdminPage({ section }: { section: AdminSection }) {
  const { user, isAdmin, isDemo, assignedRegion, signOut } = useAuth();
  const navigate = useNavigate();

  const effectiveRegion = assignedRegion?.trim() || ALL_REGIONS_LABEL;
  const isRegionLocked =
    effectiveRegion.toLowerCase() !== ALL_REGIONS_LABEL.toLowerCase();
  const demoAgencies = useMemo(() => (isDemo ? listDemoAgencies() : []), [isDemo]);

  const [bundle, setBundle] = useState<AdminDashboardBundle | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Theme preference
  const [theme, setTheme] = useState<DashboardTheme>(
    () => loadUserPreferences().dashboardTheme
  );

  // Farms directory filter state
  const [farmSearch, setFarmSearch] = useState('');
  const [farmRiskFilter, setFarmRiskFilter] = useState<
    'all' | AdminFarmDirectoryItem['riskLevel']
  >('all');

  // Curation filter & modal state
  const [reviewFilter, setReviewFilter] = useState<'all' | AdminReviewStatus>(
    'all'
  );
  const [onlyUncertain, setOnlyUncertain] = useState(false);
  const [reviewModalItem, setReviewModalItem] =
    useState<AdminDiagnosisReviewItem | null>(null);
  const [reviewFormStatus, setReviewFormStatus] =
    useState<AdminReviewStatus>('approved');
  const [reviewFormClass, setReviewFormClass] =
    useState<TomatoDiseaseClass>('Healthy');
  const [reviewFormNotes, setReviewFormNotes] = useState('');
  const [savingReviewId, setSavingReviewId] = useState<string | null>(null);

  // Broadcast alert creation state
  const [alertTitle, setAlertTitle] = useState('');
  const [alertRegion, setAlertRegion] = useState(effectiveRegion);
  const [alertSeverity, setAlertSeverity] =
    useState<AdminBroadcastSeverity>('warning');
  const [alertMessage, setAlertMessage] = useState('');
  const [savingAlert, setSavingAlert] = useState(false);
  const [busyAlertId, setBusyAlertId] = useState<string | null>(null);

  useEffect(() => {
    setAlertRegion(effectiveRegion);
  }, [effectiveRegion]);

  // Recommendation editor modal state
  const [editingRec, setEditingRec] = useState<SupabaseRecommendation | null>(
    null
  );
  const [recTitle, setRecTitle] = useState('');
  const [recSummary, setRecSummary] = useState('');
  const [recPreventionText, setRecPreventionText] = useState('');
  const [recManagementText, setRecManagementText] = useState('');
  const [recSource, setRecSource] = useState('');
  const [savingRec, setSavingRec] = useState(false);

  const loadData = useCallback(async () => {
    if (!isAdmin) return;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const data = await fetchAdminDashboardData(assignedRegion);
      setBundle(data);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Gagal memuat data Dashboard Admin.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [isAdmin, assignedRegion]);

  useEffect(() => {
    if (!isAdmin) return;
    void loadData();
    const unsubscribe = subscribeAdminRealtime(() => {
      void loadData();
    });
    return unsubscribe;
  }, [isAdmin, loadData]);

  useEffect(() => {
    setFeedbackBanner(null);
  }, [section]);

  const filteredFarms = useMemo(() => {
    if (!bundle) return [];
    const q = farmSearch.trim().toLowerCase();
    return bundle.farms.filter((farm) => {
      if (farmRiskFilter !== 'all' && farm.riskLevel !== farmRiskFilter) {
        return false;
      }
      if (!q) return true;
      return (
        farm.name.toLowerCase().includes(q) ||
        farm.location.toLowerCase().includes(q) ||
        farm.ownerName.toLowerCase().includes(q)
      );
    });
  }, [bundle, farmSearch, farmRiskFilter]);

  const filteredReviews = useMemo(() => {
    if (!bundle) return [];
    return bundle.reviews.filter((item) => {
      if (reviewFilter !== 'all' && item.reviewStatus !== reviewFilter) {
        return false;
      }
      if (onlyUncertain && !item.isUncertain) {
        return false;
      }
      return true;
    });
  }, [bundle, reviewFilter, onlyUncertain]);

  const chartDistributionData = useMemo(() => {
    if (!bundle) return [];
    const colorMap: Record<TomatoDiseaseClass, string> = {
      Healthy: '#1D9A5C',
      'Early Blight': '#D97706',
      'Late Blight': '#DC2626',
      'Bacterial Spot': '#EA580C',
      'Leaf Mold': '#CA8A04',
      'Target Spot': '#B45309',
    };
    return bundle.overview.diseaseDistribution.map((entry) => ({
      diseaseClass: entry.diseaseClass,
      name: entry.diseaseClass === 'Healthy' ? 'Sehat' : entry.diseaseClass,
      jumlah: entry.count,
      fill: colorMap[entry.diseaseClass],
    }));
  }, [bundle]);

  const healthyRatePct = useMemo(() => {
    if (!bundle || bundle.overview.totalDiagnoses === 0) return null;
    return Math.round(
      (bundle.overview.healthyDiagnoses / bundle.overview.totalDiagnoses) * 100
    );
  }, [bundle]);

  const activeAlertsCount = useMemo(
    () => (bundle ? bundle.broadcasts.filter((b) => b.isActive).length : 0),
    [bundle]
  );

  const highRiskFarmsCount = useMemo(
    () =>
      bundle
        ? bundle.farms.filter(
            (f) => f.riskLevel === 'kritis' || f.riskLevel === 'waspada'
          ).length
        : 0,
    [bundle]
  );

  const curatedReadyCount = useMemo(() => {
    if (!bundle) return 0;
    return (
      bundle.overview.approvedReviews + bundle.overview.correctedReviews
    );
  }, [bundle]);

  const openReviewModal = (item: AdminDiagnosisReviewItem) => {
    setReviewModalItem(item);
    setReviewFormStatus(
      item.reviewStatus === 'pending' ? 'approved' : item.reviewStatus
    );
    setReviewFormClass(item.verifiedClass ?? item.predictedClass);
    setReviewFormNotes(item.reviewerNotes ?? '');
  };

  const handleQuickApprove = async (item: AdminDiagnosisReviewItem) => {
    if (!user) return;
    setSavingReviewId(item.diagnosisId);
    setFeedbackBanner(null);
    try {
      await submitDiagnosisReview({
        diagnosisId: item.diagnosisId,
        reviewStatus: 'approved',
        verifiedClass: item.predictedClass,
        reviewerNotes: 'Disetujui cepat oleh kurator admin.',
        reviewerId: user.id,
      });
      await loadData();
      setFeedbackBanner({
        type: 'success',
        message: `Hasil scan ${DISEASE_GUIDES[item.predictedClass].indonesianName} berhasil disetujui.`,
      });
    } catch (err) {
      setFeedbackBanner({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Gagal menyetujui hasil scan.',
      });
    } finally {
      setSavingReviewId(null);
    }
  };

  const handleSaveReviewModal = async () => {
    if (!user || !reviewModalItem) return;
    setSavingReviewId(reviewModalItem.diagnosisId);
    setFeedbackBanner(null);
    try {
      const effectiveVerified =
        reviewFormStatus === 'rejected' ? null : reviewFormClass;
      const effectiveStatus: AdminReviewStatus =
        reviewFormStatus === 'approved' &&
        effectiveVerified &&
        effectiveVerified !== reviewModalItem.predictedClass
          ? 'corrected'
          : reviewFormStatus;

      await submitDiagnosisReview({
        diagnosisId: reviewModalItem.diagnosisId,
        reviewStatus: effectiveStatus,
        verifiedClass: effectiveVerified,
        reviewerNotes: reviewFormNotes,
        reviewerId: user.id,
      });
      setReviewModalItem(null);
      await loadData();
      setFeedbackBanner({
        type: 'success',
        message: 'Keputusan kurasi diagnosis berhasil disimpan.',
      });
    } catch (err) {
      setFeedbackBanner({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Gagal menyimpan kurasi.',
      });
    } finally {
      setSavingReviewId(null);
    }
  };

  const handleCreateBroadcast = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSavingAlert(true);
    setFeedbackBanner(null);
    try {
      await createBroadcastAlert({
        title: alertTitle,
        message: alertMessage,
        severity: alertSeverity,
        targetRegion: isRegionLocked ? effectiveRegion : alertRegion,
        createdBy: user.id,
      });
      setAlertTitle('');
      setAlertMessage('');
      setAlertRegion(effectiveRegion);
      setAlertSeverity('warning');
      await loadData();
      setFeedbackBanner({
        type: 'success',
        message:
          'Peringatan dini berhasil diterbitkan dan otomatis aktif di Dashboard Petani.',
      });
    } catch (err) {
      setFeedbackBanner({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Gagal menerbitkan peringatan dini.',
      });
    } finally {
      setSavingAlert(false);
    }
  };

  const handleToggleBroadcast = async (id: string, nextActive: boolean) => {
    setBusyAlertId(id);
    setFeedbackBanner(null);
    try {
      await toggleBroadcastAlert(id, nextActive);
      await loadData();
      setFeedbackBanner({
        type: 'success',
        message: nextActive
          ? 'Peringatan dini diaktifkan kembali di Dashboard Petani.'
          : 'Peringatan dini dinonaktifkan.',
      });
    } catch (err) {
      setFeedbackBanner({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Gagal mengubah status peringatan.',
      });
    } finally {
      setBusyAlertId(null);
    }
  };

  const handleDeleteBroadcast = async (id: string) => {
    setBusyAlertId(id);
    setFeedbackBanner(null);
    try {
      await deleteBroadcastAlert(id);
      await loadData();
      setFeedbackBanner({
        type: 'success',
        message: 'Peringatan dini berhasil dihapus.',
      });
    } catch (err) {
      setFeedbackBanner({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Gagal menghapus peringatan.',
      });
    } finally {
      setBusyAlertId(null);
    }
  };

  const openRecEditor = (rec: SupabaseRecommendation) => {
    setEditingRec(rec);
    setRecTitle(rec.title);
    setRecSummary(rec.summary);
    setRecPreventionText(rec.preventionSteps.join('\n'));
    setRecManagementText(rec.managementSteps.join('\n'));
    setRecSource(rec.referenceSource);
  };

  const handleSaveRec = async () => {
    if (!editingRec) return;
    if (!recTitle.trim() || !recSummary.trim()) {
      setFeedbackBanner({
        type: 'error',
        message: 'Judul dan ringkasan penyakit tidak boleh kosong.',
      });
      return;
    }
    setSavingRec(true);
    setFeedbackBanner(null);
    try {
      await saveRecommendationEntry({
        ...editingRec,
        title: recTitle,
        summary: recSummary,
        preventionSteps: recPreventionText.split('\n'),
        managementSteps: recManagementText.split('\n'),
        referenceSource: recSource,
      });
      setEditingRec(null);
      await loadData();
      setFeedbackBanner({
        type: 'success',
        message: `Panduan ${editingRec.diseaseClass} berhasil diperbarui.`,
      });
    } catch (err) {
      setFeedbackBanner({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Gagal menyimpan katalog penyakit.',
      });
    } finally {
      setSavingRec(false);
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

  const farmRiskSummary = useMemo(() => {
    const list = bundle?.farms ?? [];
    return {
      total: list.length,
      kritis: list.filter((f) => f.riskLevel === 'kritis').length,
      waspada: list.filter((f) => f.riskLevel === 'waspada').length,
      sehat: list.filter((f) => f.riskLevel === 'sehat').length,
      belum: list.filter((f) => f.riskLevel === 'belum_dipindai').length,
    };
  }, [bundle]);

  const meta = SECTION_META[section];

  return (
    <div className="space-y-5 min-w-0">
      {/* Cohesive Botanical Sub-Section Header Banner */}
      {section !== 'overview' && section !== 'map' && (
        <section className="relative overflow-hidden rounded-[24px] bg-gradient-to-r from-[#0F3325] via-[#174C38] to-[#1D704C] px-5 py-5 sm:px-6 sm:py-6 text-white shadow-[0_14px_32px_rgba(16,59,45,0.14)]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-[#B8E986]/16 blur-3xl"
          />
          <div className="relative z-10 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-[#B8E986]/35 bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#B8E986]">
                <MapPin className="h-3 w-3 shrink-0" />
                <span>Wilayah Kerja · {effectiveRegion}</span>
              </div>
              <h1 className="mt-2 font-display text-xl sm:text-2xl font-bold tracking-tight text-white">
                {meta.title}
              </h1>
              <p className="mt-1 max-w-2xl text-xs sm:text-sm text-white/80">
                {meta.subtitle}
              </p>
            </div>

            {section === 'farms' && bundle && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Link
                  to="/admin/map"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-3.5 py-2.5 text-xs font-semibold text-white backdrop-blur-xs transition-colors hover:bg-white/20"
                >
                  <MapIcon className="h-3.5 w-3.5 text-[#B8E986]" />
                  <span>Lihat Peta 3D</span>
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    const count = exportFarmsDirectoryCsv(filteredFarms);
                    setFeedbackBanner({
                      type: 'success',
                      message: `Rekap ${count} kebun berhasil diunduh (CSV).`,
                    });
                  }}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#B8E986] px-4 py-2.5 text-xs font-bold text-[#0F3527] shadow-sm transition-transform hover:brightness-105 active:scale-[0.98] cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Ekspor Rekap CSV</span>
                </button>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Notices */}
      {bundle?.schemaNotice && (
        <Alert tone="warning" title="Migrasi SQL Admin Diperlukan">
          {bundle.schemaNotice}
        </Alert>
      )}
      {errorMsg && (
        <Alert tone="danger" title="Gagal Memuat Data Admin">
          {errorMsg}
        </Alert>
      )}
      {feedbackBanner && (
        <Alert tone={feedbackBanner.type === 'success' ? 'healthy' : 'danger'}>
          {feedbackBanner.message}
        </Alert>
      )}

      {/* Loading skeleton */}
      {isLoading && !bundle && section !== 'settings' && (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Skeleton className="h-28 rounded-3xl" />
            <Skeleton className="h-28 rounded-3xl" />
            <Skeleton className="h-28 rounded-3xl" />
            <Skeleton className="h-28 rounded-3xl" />
          </div>
          <Skeleton className="h-72 rounded-3xl" />
        </div>
      )}

      {/* ==================== SECTION: PETA 3D WILAYAH ==================== */}
      {bundle && section === 'map' && (
        <Suspense
          fallback={<Skeleton className="h-[580px] w-full rounded-[28px]" />}
        >
          <RegionalFarmsMap3D
            farms={bundle.farms}
            regionScope={effectiveRegion}
            onOpenAlerts={() => navigate('/admin/alerts')}
          />
        </Suspense>
      )}

      {/* ==================== SECTION: OVERVIEW GLOBAL ==================== */}
      {bundle && section === 'overview' && (
        <div className="space-y-5">
          {/* Executive Botanical Hero Banner */}
          <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#0E3124] via-[#174C38] to-[#1E754F] p-5 sm:p-7 text-white shadow-[0_18px_40px_rgba(16,59,45,0.18)]">
            <img
              src="/images/tomato-greenhouse-hd.jpg"
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-[0.16] mix-blend-luminosity"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-16 -top-16 h-60 w-60 rounded-full bg-[#B8E986]/18 blur-3xl"
            />

            <div className="relative z-10 grid gap-5 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-8 space-y-3">
                <div className="inline-flex items-center gap-2 rounded-full border border-[#B8E986]/35 bg-white/10 px-3 py-1 text-[11px] font-semibold tracking-wide text-[#B8E986] backdrop-blur-sm">
                  <MapPin className="h-3.5 w-3.5 shrink-0" />
                  <span>Wilayah Kerja · {effectiveRegion}</span>
                </div>

                <div>
                  <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
                    Dashboard Dinas Pertanian &amp; PPL
                  </h1>
                  <p className="mt-1.5 max-w-2xl text-xs sm:text-sm leading-relaxed text-white/82">
                    Pantau kesehatan kebun tomat di wilayah{' '}
                    <strong className="text-white">{effectiveRegion}</strong>,
                    verifikasi hasil skrining AI petani, dan kirim peringatan
                    dini wabah secara real-time.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <Link
                    to="/admin/alerts"
                    className="inline-flex items-center gap-2 rounded-xl bg-[#B8E986] px-4 py-2.5 text-xs font-bold text-[#0F3527] shadow-sm transition-transform hover:brightness-105 active:scale-[0.98]"
                  >
                    <Megaphone className="h-3.5 w-3.5" />
                    <span>Terbitkan Peringatan Dini</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => printAdminMonitoringReportPdf(bundle)}
                    className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/12 px-4 py-2.5 text-xs font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20 cursor-pointer"
                  >
                    <FileText className="h-3.5 w-3.5 text-[#B8E986]" />
                    <span>Cetak Laporan PDF A4</span>
                  </button>
                </div>
              </div>

              {/* Frosted Regional Health Summary Card */}
              <div className="lg:col-span-4">
                <div className="rounded-2xl border border-white/18 bg-white/10 p-4 backdrop-blur-md">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#B8E986]">
                        Indeks Kesehatan Daun
                      </p>
                      <p className="mt-1 font-display text-3xl font-extrabold tabular-nums text-white">
                        {healthyRatePct !== null ? `${healthyRatePct}%` : '—'}
                      </p>
                      <p className="mt-0.5 text-[11px] text-white/75">
                        {bundle.overview.totalDiagnoses > 0
                          ? `${bundle.overview.healthyDiagnoses} dari ${bundle.overview.totalDiagnoses} scan sehat`
                          : 'Menunggu scan pertama petani'}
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
                            (163.36 * (healthyRatePct ?? 0)) / 100
                          }
                        />
                      </svg>
                      <Leaf className="absolute h-5 w-5 text-[#B8E986]" />
                    </div>
                  </div>

                  <div className="mt-3.5 grid grid-cols-3 gap-2 border-t border-white/15 pt-3 text-center">
                    <div>
                      <p className="font-display text-sm font-bold tabular-nums text-white">
                        {bundle.overview.totalFarms}
                      </p>
                      <p className="text-[10px] text-white/70">Kebun</p>
                    </div>
                    <div>
                      <p className="font-display text-sm font-bold tabular-nums text-[#FDE68A]">
                        {highRiskFarmsCount}
                      </p>
                      <p className="text-[10px] text-white/70">Waspada</p>
                    </div>
                    <div>
                      <p className="font-display text-sm font-bold tabular-nums text-[#B8E986]">
                        {bundle.overview.approvedReviews +
                          bundle.overview.correctedReviews}
                      </p>
                      <p className="text-[10px] text-white/70">Terkurasi</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Interactive Bento KPI Strip */}
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <Link to="/admin/farms" className="group block">
              <Card className="h-full p-4 sm:p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#174C38]/35 hover:shadow-[0_12px_28px_rgba(23,76,56,0.08)]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#5E6D64]">
                    Kebun Terdaftar
                  </span>
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-[#E6F5EC] to-[#D1EDDC] text-[#174C38]">
                    <Sprout className="h-4.5 w-4.5" />
                  </div>
                </div>
                <div className="mt-3 flex items-end justify-between">
                  <p className="font-display text-3xl font-bold tabular-nums text-[#18231D]">
                    {bundle.overview.totalFarms}
                  </p>
                  <ArrowUpRight className="h-4 w-4 text-[#8A9991] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#174C38]" />
                </div>
                <p className="mt-1.5 text-[11px] text-[#5E6D64]">
                  {bundle.overview.topLocations.length} titik lokasi ·{' '}
                  {highRiskFarmsCount > 0
                    ? `${highRiskFarmsCount} perlu perhatian`
                    : 'semua terpantau aman'}
                </p>
              </Card>
            </Link>

            <Link to="/admin/reports" className="group block">
              <Card className="h-full p-4 sm:p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#174C38]/35 hover:shadow-[0_12px_28px_rgba(23,76,56,0.08)]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#5E6D64]">
                    Total Scan AI
                  </span>
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-[#E6F4FE] to-[#D0E9FC] text-[#1D5B96]">
                    <Activity className="h-4.5 w-4.5" />
                  </div>
                </div>
                <div className="mt-3 flex items-end justify-between">
                  <p className="font-display text-3xl font-bold tabular-nums text-[#18231D]">
                    {bundle.overview.totalDiagnoses}
                  </p>
                  <ArrowUpRight className="h-4 w-4 text-[#8A9991] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#174C38]" />
                </div>
                <p className="mt-1.5 text-[11px] text-[#5E6D64]">
                  <span className="font-semibold text-[#174C38]">
                    {bundle.overview.healthyDiagnoses} sehat
                  </span>{' '}
                  ·{' '}
                  <span className="font-semibold text-[#B45309]">
                    {bundle.overview.diseasedDiagnoses} bergejala
                  </span>
                </p>
              </Card>
            </Link>

            <Link to="/admin/curation" className="group block">
              <Card className="h-full p-4 sm:p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#D97706]/40 hover:shadow-[0_12px_28px_rgba(217,119,6,0.08)]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#5E6D64]">
                    Antrean Kurasi AI
                  </span>
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-[#FEF3C7] to-[#FDE68A] text-[#92400E]">
                    <ClipboardCheck className="h-4.5 w-4.5" />
                  </div>
                </div>
                <div className="mt-3 flex items-end justify-between">
                  <p className="font-display text-3xl font-bold tabular-nums text-[#18231D]">
                    {bundle.overview.pendingReviews}
                  </p>
                  <ArrowUpRight className="h-4 w-4 text-[#8A9991] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#92400E]" />
                </div>
                <p className="mt-1.5 text-[11px] text-[#5E6D64]">
                  {bundle.overview.uncertainDiagnoses} keyakinan rendah (&lt;60%)
                </p>
              </Card>
            </Link>

            <Link to="/admin/alerts" className="group block">
              <Card className="h-full p-4 sm:p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#174C38]/35 hover:shadow-[0_12px_28px_rgba(23,76,56,0.08)]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#5E6D64]">
                    Peringatan Dini Aktif
                  </span>
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-[#FEE2E2] to-[#FECACA] text-[#B91C1C]">
                    <Megaphone className="h-4.5 w-4.5" />
                  </div>
                </div>
                <div className="mt-3 flex items-end justify-between">
                  <p className="font-display text-3xl font-bold tabular-nums text-[#18231D]">
                    {activeAlertsCount}
                  </p>
                  <ArrowUpRight className="h-4 w-4 text-[#8A9991] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#174C38]" />
                </div>
                <p className="mt-1.5 text-[11px] text-[#5E6D64]">
                  Tayang otomatis di Dashboard Petani
                </p>
              </Card>
            </Link>
          </div>

          {/* Analytics Charts Row */}
          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="p-5 sm:p-6">
              <div className="mb-4 flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EAF4EE] text-[#174C38]">
                    <BarChart3 className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="font-display text-sm font-bold text-[#18231D]">
                      Distribusi 6 Kelas Daun Wilayah
                    </h2>
                    <p className="text-[11px] text-[#5E6D64]">
                      Menggunakan label terverifikasi kurator bila sudah dikoreksi
                    </p>
                  </div>
                </div>
                <Badge tone="neutral">6 Kelas</Badge>
              </div>
              {bundle.overview.totalDiagnoses === 0 ? (
                <div className="flex h-56 flex-col items-center justify-center rounded-2xl border border-dashed border-[#D3E0D7] bg-gradient-to-b from-[#F7FAF8] to-[#F2F6F3] p-5 text-center">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-[#174C38] shadow-sm">
                    <BarChart3 className="h-5 w-5" />
                  </div>
                  <p className="mt-3 text-xs font-bold text-[#18231D]">
                    Menunggu Pemindaian Daun Wilayah {effectiveRegion}
                  </p>
                  <p className="mt-1 max-w-xs text-[11px] leading-relaxed text-[#5E6D64]">
                    Grafik otomatis terisi real-time saat petani menyimpan hasil
                    AI Diagnosis.
                  </p>
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5">
                    {chartDistributionData.map((item) => (
                      <span
                        key={item.diseaseClass}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#E2EAE4] bg-white px-2.5 py-0.5 text-[10px] font-medium text-[#4E5E55]"
                      >
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: item.fill }}
                        />
                        {item.name}
                      </span>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={chartDistributionData}
                      margin={{ top: 8, right: 8, left: -18, bottom: 8 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5EAE6" />
                      <XAxis
                        dataKey="name"
                        tick={{ fontSize: 10, fill: '#5E6D64' }}
                        interval={0}
                        angle={-14}
                        textAnchor="end"
                        height={42}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fontSize: 10, fill: '#5E6D64' }}
                      />
                      <Tooltip />
                      <Bar
                        dataKey="jumlah"
                        name="Jumlah Scan"
                        radius={[8, 8, 0, 0]}
                      >
                        {chartDistributionData.map((entry) => (
                          <Cell key={entry.diseaseClass} fill={entry.fill} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>

            <Card className="p-5 sm:p-6">
              <div className="mb-4 flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E6F4FE] text-[#1D5B96]">
                    <Activity className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="font-display text-sm font-bold text-[#18231D]">
                      Tren Pemindaian Harian (14 Hari)
                    </h2>
                    <p className="text-[11px] text-[#5E6D64]">
                      Perbandingan daun sehat vs terindikasi gejala penyakit
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-[10px] font-semibold">
                  <span className="inline-flex items-center gap-1 text-[#174C38]">
                    <span className="h-2 w-2 rounded-full bg-[#1D9A5C]" />
                    Sehat
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#B45309]">
                    <span className="h-2 w-2 rounded-full bg-[#D97706]" />
                    Gejala
                  </span>
                </div>
              </div>
              {bundle.overview.dailyTrend.length === 0 ? (
                <div className="flex h-56 flex-col items-center justify-center rounded-2xl border border-dashed border-[#D3E0D7] bg-gradient-to-b from-[#F7FAF8] to-[#F2F6F3] p-5 text-center">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-[#1D5B96] shadow-sm">
                    <Activity className="h-5 w-5" />
                  </div>
                  <p className="mt-3 text-xs font-bold text-[#18231D]">
                    Belum Ada Tren Harian Tercatat
                  </p>
                  <p className="mt-1 max-w-xs text-[11px] leading-relaxed text-[#5E6D64]">
                    Kurva perbandingan harian akan terbentuk otomatis begitu ada
                    aktivitas pemindaian daun di wilayah ini.
                  </p>
                </div>
              ) : (
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={bundle.overview.dailyTrend}
                      margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5EAE6" />
                      <XAxis
                        dataKey="date"
                        tick={{ fontSize: 10, fill: '#5E6D64' }}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fontSize: 10, fill: '#5E6D64' }}
                      />
                      <Tooltip />
                      <Area
                        type="monotone"
                        dataKey="healthy"
                        name="Sehat"
                        stroke="#1D9A5C"
                        strokeWidth={2}
                        fill="#1D9A5C"
                        fillOpacity={0.18}
                      />
                      <Area
                        type="monotone"
                        dataKey="diseased"
                        name="Bergejala"
                        stroke="#D97706"
                        strokeWidth={2}
                        fill="#D97706"
                        fillOpacity={0.18}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>
          </div>

          {/* Bottom Bento Row */}
          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="p-5 sm:p-6">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EAF4EE] text-[#174C38]">
                    <MapPin className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="font-display text-sm font-bold text-[#18231D]">
                      Radar Wilayah Kebun &amp; Temuan Gejala
                    </h2>
                    <p className="text-[11px] text-[#5E6D64]">
                      Sebaran lokasi kebun terpantau di {effectiveRegion}
                    </p>
                  </div>
                </div>
                <Link
                  to="/admin/farms"
                  className="inline-flex items-center gap-1 rounded-full bg-[#EAF4EE] px-3 py-1 text-[11px] font-semibold text-[#174C38] hover:bg-[#DCEEE3] transition-colors"
                >
                  <span>Semua Kebun</span>
                  <ArrowUpRight className="h-3 w-3" />
                </Link>
              </div>
              {bundle.overview.topLocations.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#D3E0D7] bg-[#F7FAF8] p-5 text-center text-xs text-[#5E6D64]">
                  Belum ada kebun terdaftar di wilayah{' '}
                  <strong>{effectiveRegion}</strong>.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {bundle.overview.topLocations.map((loc) => (
                    <div
                      key={loc.location}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-[#E4EBE6] bg-[#F7FAF8] px-4 py-3 transition-colors hover:border-[#174C38]/30"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={cn(
                            'flex h-8 w-8 shrink-0 items-center justify-center rounded-xl',
                            loc.diseasedScans > 0
                              ? 'bg-[#FEF3C7] text-[#B45309]'
                              : 'bg-[#E6F5EC] text-[#174C38]'
                          )}
                        >
                          <Sprout className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-[#18231D]">
                            {loc.location}
                          </p>
                          <p className="text-[11px] text-[#5E6D64]">
                            {loc.farms} kebun terdaftar
                          </p>
                        </div>
                      </div>
                      <Badge
                        tone={loc.diseasedScans > 0 ? 'warning' : 'healthy'}
                      >
                        {loc.diseasedScans} temuan gejala
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card className="p-5 sm:p-6">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EAF4EE] text-[#174C38]">
                    <ShieldCheck className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="font-display text-sm font-bold text-[#18231D]">
                      Status Kurasi Human-in-the-Loop
                    </h2>
                    <p className="text-[11px] text-[#5E6D64]">
                      Kualitas verifikasi sampel oleh petugas PPL
                    </p>
                  </div>
                </div>
                <Link
                  to="/admin/curation"
                  className="inline-flex items-center gap-1 rounded-full bg-[#EAF4EE] px-3 py-1 text-[11px] font-semibold text-[#174C38] hover:bg-[#DCEEE3] transition-colors"
                >
                  <span>Buka Antrean</span>
                  <ArrowUpRight className="h-3 w-3" />
                </Link>
              </div>

              {/* Segmented Progress Bar */}
              <div className="mb-3.5 h-2.5 w-full overflow-hidden rounded-full bg-[#E8EFEA] flex">
                {bundle.overview.totalDiagnoses > 0 ? (
                  <>
                    <div
                      className="h-full bg-[#1D9A5C]"
                      style={{
                        width: `${(bundle.overview.approvedReviews / bundle.overview.totalDiagnoses) * 100}%`,
                      }}
                    />
                    <div
                      className="h-full bg-[#D97706]"
                      style={{
                        width: `${(bundle.overview.correctedReviews / bundle.overview.totalDiagnoses) * 100}%`,
                      }}
                    />
                    <div
                      className="h-full bg-[#DC2626]"
                      style={{
                        width: `${(bundle.overview.rejectedReviews / bundle.overview.totalDiagnoses) * 100}%`,
                      }}
                    />
                  </>
                ) : (
                  <div className="h-full w-0" />
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-2xl border border-[#E4EBE6] bg-[#F7FAF8] p-3.5">
                  <p className="text-[11px] font-medium text-[#5E6D64]">
                    Menunggu Review
                  </p>
                  <p className="mt-1 font-display text-2xl font-bold tabular-nums text-[#18231D]">
                    {bundle.overview.pendingReviews}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#CBEAD6] bg-[#EDF7F1] p-3.5">
                  <p className="text-[11px] font-medium text-[#174C38]">
                    Disetujui
                  </p>
                  <p className="mt-1 font-display text-2xl font-bold tabular-nums text-[#174C38]">
                    {bundle.overview.approvedReviews}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] p-3.5">
                  <p className="text-[11px] font-medium text-[#92400E]">
                    Dikoreksi Ahli
                  </p>
                  <p className="mt-1 font-display text-2xl font-bold tabular-nums text-[#B45309]">
                    {bundle.overview.correctedReviews}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#FECACA] bg-[#FEF2F2] p-3.5">
                  <p className="text-[11px] font-medium text-[#991B1B]">
                    Sampel Ditolak
                  </p>
                  <p className="mt-1 font-display text-2xl font-bold tabular-nums text-[#B91C1C]">
                    {bundle.overview.rejectedReviews}
                  </p>
                </div>
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* ==================== SECTION: DATA KEBUN & WILAYAH ==================== */}
      {bundle && section === 'farms' && (
        <div className="space-y-4">
          {/* Quick Interactive Risk Summary Strip */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {(
              [
                {
                  id: 'all',
                  label: 'Total Kebun',
                  value: farmRiskSummary.total,
                  sub: `${farmRiskSummary.belum} belum dipindai`,
                  iconBg: 'bg-[#E6F5EC] text-[#174C38]',
                  activeRing: 'border-[#174C38] ring-2 ring-[#174C38]/15',
                },
                {
                  id: 'kritis',
                  label: 'Prioritas Kritis',
                  value: farmRiskSummary.kritis,
                  sub: 'Perlu penanganan cepat',
                  iconBg: 'bg-[#FEE2E2] text-[#B91C1C]',
                  activeRing: 'border-[#DC2626] ring-2 ring-[#DC2626]/15',
                },
                {
                  id: 'waspada',
                  label: 'Status Waspada',
                  value: farmRiskSummary.waspada,
                  sub: 'Pantau gejala / lembap',
                  iconBg: 'bg-[#FEF3C7] text-[#B45309]',
                  activeRing: 'border-[#D97706] ring-2 ring-[#D97706]/15',
                },
                {
                  id: 'sehat',
                  label: 'Kondisi Sehat',
                  value: farmRiskSummary.sehat,
                  sub: 'Bebas temuan gejala',
                  iconBg: 'bg-[#DCFCE7] text-[#15803D]',
                  activeRing: 'border-[#1D9A5C] ring-2 ring-[#1D9A5C]/15',
                },
              ] as const
            ).map((tile) => {
              const selected = farmRiskFilter === tile.id;
              return (
                <button
                  key={tile.id}
                  type="button"
                  onClick={() => setFarmRiskFilter(tile.id)}
                  className={cn(
                    'rounded-[22px] border bg-white p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm cursor-pointer',
                    selected
                      ? tile.activeRing
                      : 'border-[#E6E8E3] hover:border-[#174C38]/30'
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-[#5E6D64]">
                      {tile.label}
                    </span>
                    <span
                      className={cn(
                        'inline-flex h-7 w-7 items-center justify-center rounded-xl text-xs font-bold',
                        tile.iconBg
                      )}
                    >
                      <Sprout className="h-3.5 w-3.5" />
                    </span>
                  </div>
                  <p className="mt-2 font-display text-2xl font-bold tabular-nums text-[#18231D]">
                    {tile.value}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#718078]">
                    {tile.sub}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Filter & Search Toolbar */}
          <Card className="p-3.5 sm:p-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: `Semua (${farmRiskSummary.total})` },
                    { id: 'kritis', label: `Kritis (${farmRiskSummary.kritis})` },
                    {
                      id: 'waspada',
                      label: `Waspada (${farmRiskSummary.waspada})`,
                    },
                    { id: 'sehat', label: `Sehat (${farmRiskSummary.sehat})` },
                    {
                      id: 'belum_dipindai',
                      label: `Belum Dipindai (${farmRiskSummary.belum})`,
                    },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setFarmRiskFilter(item.id)}
                    className={cn(
                      'rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer',
                      farmRiskFilter === item.id
                        ? 'bg-gradient-to-r from-[#174C38] to-[#1D7A52] text-white shadow-sm'
                        : 'bg-[#F4F7F5] text-[#5E6D64] hover:bg-[#EAF1EC] hover:text-[#18231D]'
                    )}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="relative w-full lg:w-72">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#718078]" />
                <input
                  type="text"
                  value={farmSearch}
                  onChange={(e) => setFarmSearch(e.target.value)}
                  placeholder="Cari nama kebun, pemilik, atau desa..."
                  className="w-full rounded-xl border border-[#DCE5DF] bg-[#F8FAF8] py-2 pl-9 pr-3 text-xs text-[#18231D] focus:border-[#174C38] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          </Card>

          {filteredFarms.length === 0 ? (
            <Card className="p-10 text-center">
              <div className="mx-auto flex h-13 w-13 items-center justify-center rounded-2xl bg-[#EAF4EE] text-[#174C38]">
                <Sprout className="h-6 w-6" />
              </div>
              <h3 className="mt-3.5 font-display text-base font-bold text-[#18231D]">
                Tidak Ada Kebun Sesuai Filter
              </h3>
              <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-[#5E6D64]">
                Ubah kata kunci pencarian atau pilih filter status risiko
                lainnya untuk melihat seluruh kebun di wilayah{' '}
                <strong>{effectiveRegion}</strong>.
              </p>
              {farmRiskFilter !== 'all' && (
                <div className="mt-4">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setFarmRiskFilter('all');
                      setFarmSearch('');
                    }}
                  >
                    Tampilkan Semua Kebun
                  </Button>
                </div>
              )}
            </Card>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {filteredFarms.map((farm) => {
                const riskMeta = getFarmRiskMeta(farm.riskLevel);
                const topAccent =
                  farm.riskLevel === 'kritis'
                    ? 'from-[#DC2626] to-[#F87171]'
                    : farm.riskLevel === 'waspada'
                      ? 'from-[#D97706] to-[#FBBF24]'
                      : farm.riskLevel === 'sehat'
                        ? 'from-[#174C38] to-[#1D9A5C]'
                        : 'from-[#6B8F7B] to-[#9BB8A8]';
                const healthyPct =
                  farm.totalScans > 0
                    ? Math.round((farm.healthyScans / farm.totalScans) * 100)
                    : null;

                return (
                  <Card
                    key={farm.id}
                    className="relative overflow-hidden p-0 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#174C38]/35 hover:shadow-[0_14px_30px_rgba(23,76,56,0.08)]"
                  >
                    <div
                      className={cn(
                        'h-1.5 w-full bg-gradient-to-r',
                        topAccent
                      )}
                    />
                    <div className="p-5 space-y-4">
                      {/* Header */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#E6F5EC] to-[#D1EDDC] text-[#174C38]">
                            <Sprout className="h-5 w-5" />
                          </span>
                          <div className="min-w-0">
                            <h3 className="truncate font-display text-base font-bold text-[#18231D]">
                              {farm.name}
                            </h3>
                            <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#5E6D64]">
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="h-3.5 w-3.5 shrink-0 text-[#174C38]" />
                                {farm.location}
                              </span>
                              <span>·</span>
                              <span>
                                Pemilik:{' '}
                                <strong className="text-[#18231D]">
                                  {farm.ownerName}
                                </strong>
                              </span>
                            </p>
                          </div>
                        </div>
                        <Badge tone={riskMeta.tone}>{riskMeta.label}</Badge>
                      </div>

                      {farm.notes && (
                        <p className="rounded-xl border border-[#EAEFE9] bg-[#F8FAF8] px-3 py-2 text-[11px] leading-relaxed text-[#5E6D64]">
                          {farm.notes}
                        </p>
                      )}

                      {/* Semantic Scan Metrics */}
                      <div className="grid grid-cols-3 gap-2.5 text-center">
                        <div className="rounded-2xl border border-[#E6ECE8] bg-[#F7FAF8] p-3">
                          <p className="text-[10.5px] font-medium text-[#5E6D64]">
                            Total Scan
                          </p>
                          <p className="mt-1 font-display text-xl font-bold tabular-nums text-[#18231D]">
                            {farm.totalScans}
                          </p>
                        </div>
                        <div className="rounded-2xl border border-[#CBEAD6] bg-[#EDF7F1] p-3">
                          <p className="text-[10.5px] font-medium text-[#174C38]">
                            Daun Sehat
                          </p>
                          <p className="mt-1 font-display text-xl font-bold tabular-nums text-[#174C38]">
                            {farm.healthyScans}
                          </p>
                        </div>
                        <div className="rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] p-3">
                          <p className="text-[10.5px] font-medium text-[#92400E]">
                            Bergejala
                          </p>
                          <p className="mt-1 font-display text-xl font-bold tabular-nums text-[#B45309]">
                            {farm.diseasedScans}
                          </p>
                        </div>
                      </div>

                      {/* Health Ratio Bar */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-medium text-[#5E6D64]">
                            Rasio Kesehatan Daun
                          </span>
                          <span className="font-bold text-[#18231D]">
                            {healthyPct !== null
                              ? `${healthyPct}% Sehat`
                              : 'Menunggu scan pertama'}
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-[#E9EFEA]">
                          <div
                            className={cn(
                              'h-full rounded-full transition-all',
                              healthyPct === null
                                ? 'w-0'
                                : healthyPct >= 80
                                  ? 'bg-[#1D9A5C]'
                                  : healthyPct >= 50
                                    ? 'bg-[#D97706]'
                                    : 'bg-[#DC2626]'
                            )}
                            style={{ width: `${healthyPct ?? 0}%` }}
                          />
                        </div>
                      </div>

                      {/* Footer Metadata & Action */}
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E6E8E3] pt-3 text-[11px]">
                        <div className="flex flex-wrap items-center gap-2 text-[#5E6D64]">
                          <span className="rounded-full bg-[#F4F7F5] px-2.5 py-1">
                            Dominan:{' '}
                            <strong className="text-[#18231D]">
                              {farm.dominantDisease
                                ? DISEASE_GUIDES[farm.dominantDisease]
                                    .indonesianName
                                : 'Tidak ada gejala'}
                            </strong>
                          </span>
                          {farm.latestTemperatureC !== null &&
                          farm.latestHumidity !== null ? (
                            <span className="inline-flex items-center gap-2 rounded-full bg-[#F4F7F5] px-2.5 py-1 font-medium text-[#18231D]">
                              <span className="inline-flex items-center gap-0.5">
                                <Thermometer className="h-3 w-3 text-[#174C38]" />
                                {farm.latestTemperatureC.toFixed(1)}°C
                              </span>
                              <span className="inline-flex items-center gap-0.5">
                                <Droplets className="h-3 w-3 text-[#174C38]" />
                                {Math.round(farm.latestHumidity)}%
                              </span>
                            </span>
                          ) : (
                            <span className="rounded-full bg-[#F4F7F5] px-2.5 py-1 text-[#718078]">
                              Belum ada log cuaca
                            </span>
                          )}
                        </div>

                        {(farm.riskLevel === 'kritis' ||
                          farm.riskLevel === 'waspada') && (
                          <Link
                            to="/admin/alerts"
                            className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-3 py-1 font-semibold text-[#92400E] hover:bg-[#FDE68A] transition-colors"
                          >
                            <Megaphone className="h-3 w-3" />
                            <span>Kirim Peringatan</span>
                          </Link>
                        )}
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ==================== SECTION: KURASI SCAN AI ==================== */}
      {bundle && section === 'curation' && (
        <div className="space-y-4">
          <Card className="p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: 'Semua' },
                    { id: 'pending', label: 'Menunggu' },
                    { id: 'approved', label: 'Disetujui' },
                    { id: 'corrected', label: 'Dikoreksi' },
                    { id: 'rejected', label: 'Ditolak' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setReviewFilter(item.id)}
                    className={cn(
                      'rounded-full px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
                      reviewFilter === item.id
                        ? 'bg-[#174C38] text-white'
                        : 'bg-[#F6F7F4] text-[#5E6D64] hover:text-[#18231D]'
                    )}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#4E5E55] cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlyUncertain}
                  onChange={(e) => setOnlyUncertain(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#174C38]"
                />
                <span>Prioritaskan keyakinan rendah (&lt;60%)</span>
              </label>
            </div>
          </Card>

          {filteredReviews.length === 0 ? (
            <Card className="p-8 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EAF4EE] text-[#174C38]">
                <ClipboardCheck className="h-6 w-6" />
              </div>
              <h3 className="mt-3 font-display text-base font-bold text-[#18231D]">
                {bundle.reviews.length === 0
                  ? 'Belum Ada Riwayat Scan untuk Dikurasi'
                  : 'Tidak Ada Data Sesuai Filter'}
              </h3>
              <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[#5E6D64]">
                {bundle.reviews.length === 0
                  ? 'Antrean ini hanya menampilkan hasil inferensi AI nyata dari akun petani. Begitu petani menyimpan hasil pemindaian daun, sampel akan otomatis masuk secara real-time untuk diverifikasi kurator.'
                  : 'Ubah filter status atau matikan filter keyakinan rendah untuk melihat seluruh antrean.'}
              </p>
            </Card>
          ) : (
            <div className="space-y-3">
              {filteredReviews.map((item) => {
                const statusMeta = getReviewStatusMeta(item.reviewStatus);
                const predGuide = DISEASE_GUIDES[item.predictedClass];
                const verifiedGuide = item.verifiedClass
                  ? DISEASE_GUIDES[item.verifiedClass]
                  : null;
                const isBusy = savingReviewId === item.diagnosisId;

                return (
                  <Card key={item.diagnosisId} className="p-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-display text-sm font-bold text-[#18231D]">
                            {predGuide.indonesianName}
                          </span>
                          <Badge
                            tone={item.isUncertain ? 'warning' : 'neutral'}
                          >
                            {formatConfidencePercent(item.confidence)}
                            {item.isUncertain ? ' · Ragu' : ''}
                          </Badge>
                          <Badge tone={statusMeta.tone}>
                            {statusMeta.label}
                          </Badge>
                        </div>

                        <p className="text-xs text-[#5E6D64]">
                          Petani: <strong>{item.farmerName}</strong>
                          {item.farmName ? ` · Kebun: ${item.farmName}` : ''} ·{' '}
                          {formatIndonesianDate(item.createdAt)} · Model{' '}
                          <code>{item.modelVersion}</code>
                          {item.backend ? ` (${item.backend.toUpperCase()})` : ''}
                        </p>

                        {verifiedGuide &&
                          item.verifiedClass !== item.predictedClass && (
                            <p className="text-xs font-medium text-[#B45309]">
                              Label Terverifikasi Kurator:{' '}
                              <strong>{verifiedGuide.indonesianName}</strong>
                            </p>
                          )}

                        {item.reviewerNotes && (
                          <p className="text-[11px] italic text-[#5E6D64]">
                            Catatan kurator: "{item.reviewerNotes}"
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {item.reviewStatus !== 'approved' && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            isLoading={isBusy}
                            leftIcon={
                              <CheckCircle2 className="h-3.5 w-3.5 text-[#174C38]" />
                            }
                            onClick={() => void handleQuickApprove(item)}
                          >
                            Setujui
                          </Button>
                        )}
                        <Button
                          type="button"
                          size="sm"
                          leftIcon={<Edit3 className="h-3.5 w-3.5" />}
                          onClick={() => openReviewModal(item)}
                        >
                          Tinjau / Koreksi
                        </Button>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ==================== SECTION: PERINGATAN DINI / BROADCAST ==================== */}
      {bundle && section === 'alerts' && (
        <div className="grid gap-5 lg:grid-cols-12">
          <Card className="p-5 lg:col-span-5 h-fit">
            <div className="mb-4 flex items-center gap-2">
              <Megaphone className="h-4 w-4 text-[#174C38]" />
              <h2 className="font-display text-base font-bold text-[#18231D]">
                Terbitkan Peringatan Baru
              </h2>
            </div>

            <form onSubmit={(e) => void handleCreateBroadcast(e)} className="space-y-3.5">
              <Input
                label="Judul Peringatan"
                placeholder="Mis. Waspada Hawar Daun (Late Blight)"
                value={alertTitle}
                onChange={(e) => setAlertTitle(e.target.value)}
                required
              />
              <Input
                label="Target Wilayah"
                placeholder="Mis. Banyumas, Jawa Tengah atau Semua Wilayah"
                value={isRegionLocked ? effectiveRegion : alertRegion}
                disabled={isRegionLocked}
                onChange={(e) => setAlertRegion(e.target.value)}
              />
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#18231D]">
                  Tingkat Urgensi
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'info', label: 'Info' },
                      { id: 'warning', label: 'Waspada' },
                      { id: 'danger', label: 'Kritis' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setAlertSeverity(opt.id)}
                      className={cn(
                        'rounded-xl border py-2 text-xs font-semibold transition-colors cursor-pointer',
                        alertSeverity === opt.id
                          ? 'border-[#174C38] bg-[#174C38] text-white'
                          : 'border-[#DCE5DF] bg-white text-[#4E5E55]'
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#18231D]">
                  Isi Pesan / Anjuran PPL
                </label>
                <textarea
                  rows={4}
                  required
                  value={alertMessage}
                  onChange={(e) => setAlertMessage(e.target.value)}
                  placeholder="Tuliskan himbauan pengendalian, jadwal inspeksi daun, atau peringatan kelembapan tinggi..."
                  className="w-full rounded-xl border border-[#DCE5DF] bg-white px-3 py-2 text-xs text-[#18231D] focus:border-[#174C38] focus:outline-none"
                />
              </div>
              <Button
                type="submit"
                className="w-full"
                isLoading={savingAlert}
              >
                Terbitkan ke Dashboard Petani
              </Button>
            </form>
          </Card>

          <div className="space-y-3 lg:col-span-7">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-bold text-[#18231D]">
                Daftar Peringatan ({bundle.broadcasts.length})
              </h2>
              <span className="text-[11px] text-[#5E6D64]">
                Peringatan aktif langsung muncul di <code>/dashboard</code> petani
              </span>
            </div>

            {bundle.broadcasts.length === 0 ? (
              <Card className="p-8 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EAF4EE] text-[#174C38]">
                  <Megaphone className="h-6 w-6" />
                </div>
                <h3 className="mt-3 font-display text-sm font-bold text-[#18231D]">
                  Belum Ada Peringatan Dini Diterbitkan
                </h3>
                <p className="mx-auto mt-1 max-w-sm text-xs text-[#5E6D64]">
                  Gunakan formulir di samping untuk mengirim peringatan wabah
                  atau cuaca ekstrem ke seluruh petani.
                </p>
              </Card>
            ) : (
              bundle.broadcasts.map((alert) => {
                const sevMeta = getSeverityMeta(alert.severity);
                const isBusy = busyAlertId === alert.id;
                return (
                  <Card key={alert.id} className="p-4 space-y-2.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-display text-sm font-bold text-[#18231D]">
                            {alert.title}
                          </h3>
                          <Badge tone={sevMeta.tone}>{sevMeta.label}</Badge>
                          <Badge tone={alert.isActive ? 'healthy' : 'neutral'}>
                            {alert.isActive ? 'Aktif' : 'Nonaktif'}
                          </Badge>
                        </div>
                        <p className="mt-0.5 text-[11px] text-[#5E6D64]">
                          Wilayah: <strong>{alert.targetRegion}</strong> ·{' '}
                          {formatIndonesianDate(alert.createdAt)}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          isLoading={isBusy}
                          onClick={() =>
                            void handleToggleBroadcast(
                              alert.id,
                              !alert.isActive
                            )
                          }
                        >
                          {alert.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="danger"
                          isLoading={isBusy}
                          aria-label="Hapus peringatan"
                          onClick={() => void handleDeleteBroadcast(alert.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>

                    <p className="text-xs leading-relaxed text-[#4E5E55]">
                      {alert.message}
                    </p>
                  </Card>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* ==================== SECTION: KATALOG PENYAKIT ==================== */}
      {bundle && section === 'diseases' && (
        <div className="grid gap-4 md:grid-cols-2">
          {bundle.recommendations.map((rec) => (
            <Card
              key={rec.diseaseClass}
              className="flex flex-col justify-between p-5"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Badge
                      tone={
                        rec.diseaseClass === 'Healthy'
                          ? 'healthy'
                          : rec.diseaseClass === 'Late Blight'
                            ? 'danger'
                            : 'warning'
                      }
                    >
                      {rec.diseaseClass}
                    </Badge>
                    <h3 className="mt-2 font-display text-base font-bold text-[#18231D]">
                      {rec.title}
                    </h3>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    leftIcon={<Edit3 className="h-3.5 w-3.5" />}
                    onClick={() => openRecEditor(rec)}
                  >
                    Edit
                  </Button>
                </div>

                <p className="mt-2 text-xs leading-relaxed text-[#5E6D64]">
                  {rec.summary}
                </p>

                <div className="mt-3 grid grid-cols-2 gap-2 text-[11px]">
                  <div className="rounded-xl bg-[#F6F7F4] px-3 py-2">
                    <span className="font-semibold text-[#18231D]">
                      {rec.preventionSteps.length} langkah
                    </span>
                    <p className="text-[#5E6D64]">Pencegahan</p>
                  </div>
                  <div className="rounded-xl bg-[#F6F7F4] px-3 py-2">
                    <span className="font-semibold text-[#18231D]">
                      {rec.managementSteps.length} langkah
                    </span>
                    <p className="text-[#5E6D64]">Penanganan</p>
                  </div>
                </div>
              </div>

              <p className="mt-3 border-t border-[#E6E8E3] pt-2.5 text-[11px] text-[#5E6D64]">
                Sumber: <strong>{rec.referenceSource}</strong>
              </p>
            </Card>
          ))}
        </div>
      )}

      {/* ==================== SECTION: LAPORAN & EKSPOR DATASET ==================== */}
      {bundle && section === 'reports' && (
        <div className="grid gap-4 md:grid-cols-3">
          <Card className="flex flex-col justify-between p-5 space-y-4">
            <div className="space-y-2">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EAF4EE] text-[#174C38]">
                <FileJson className="h-5 w-5" />
              </div>
              <h2 className="font-display text-base font-bold text-[#18231D]">
                Dataset Terkurasi AI
              </h2>
              <p className="text-xs leading-relaxed text-[#5E6D64]">
                Ekspor seluruh sampel scan yang sudah berstatus{' '}
                <strong>Disetujui</strong> atau <strong>Dikoreksi</strong> untuk
                kebutuhan pelatihan ulang <code>ml/train_mobilenetv3.py</code>.
              </p>
              <div className="rounded-xl bg-[#F6F7F4] px-3 py-2 text-xs">
                Sampel siap ekspor:{' '}
                <strong className="text-[#174C38]">
                  {curatedReadyCount} sampel
                </strong>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                className="flex-1"
                leftIcon={<Download className="h-3.5 w-3.5" />}
                onClick={() => {
                  const n = exportCuratedDatasetCsv(bundle.reviews);
                  setFeedbackBanner({
                    type: 'success',
                    message: `Dataset terkurasi (${n} baris) diunduh dalam format CSV.`,
                  });
                }}
              >
                CSV
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="flex-1"
                leftIcon={<Download className="h-3.5 w-3.5" />}
                onClick={() => {
                  const n = exportCuratedDatasetJson(bundle.reviews);
                  setFeedbackBanner({
                    type: 'success',
                    message: `Dataset terkurasi (${n} sampel) diunduh dalam format JSON.`,
                  });
                }}
              >
                JSON
              </Button>
            </div>
          </Card>

          <Card className="flex flex-col justify-between p-5 space-y-4">
            <div className="space-y-2">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EAF4EE] text-[#174C38]">
                <FileSpreadsheet className="h-5 w-5" />
              </div>
              <h2 className="font-display text-base font-bold text-[#18231D]">
                Rekap Kebun &amp; Wilayah
              </h2>
              <p className="text-xs leading-relaxed text-[#5E6D64]">
                Unduh tabel rekap seluruh kebun terdaftar, status risiko
                penyakit, penyakit dominan, serta pembacaan suhu dan kelembapan
                terakhir.
              </p>
              <div className="rounded-xl bg-[#F6F7F4] px-3 py-2 text-xs">
                Total kebun terdata:{' '}
                <strong className="text-[#174C38]">
                  {bundle.farms.length} kebun
                </strong>
              </div>
            </div>

            <Button
              type="button"
              size="sm"
              className="w-full"
              leftIcon={<Download className="h-3.5 w-3.5" />}
              onClick={() => {
                const n = exportFarmsDirectoryCsv(bundle.farms);
                setFeedbackBanner({
                  type: 'success',
                  message: `Rekap ${n} kebun berhasil diunduh (CSV).`,
                });
              }}
            >
              Unduh Rekap Kebun (CSV)
            </Button>
          </Card>

          <Card className="flex flex-col justify-between p-5 space-y-4">
            <div className="space-y-2">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EAF4EE] text-[#174C38]">
                <FileText className="h-5 w-5" />
              </div>
              <h2 className="font-display text-base font-bold text-[#18231D]">
                Laporan Monitoring PDF A4
              </h2>
              <p className="text-xs leading-relaxed text-[#5E6D64]">
                Cetak ringkasan eksekutif kesehatan kebun, distribusi 6 kelas
                penyakit, dan daftar wilayah prioritas untuk kelompok tani atau
                Dinas Pertanian.
              </p>
              <div className="rounded-xl bg-[#F6F7F4] px-3 py-2 text-xs">
                Total scan tercakup:{' '}
                <strong className="text-[#174C38]">
                  {bundle.overview.totalDiagnoses} pemindaian
                </strong>
              </div>
            </div>

            <Button
              type="button"
              size="sm"
              className="w-full"
              leftIcon={<FileText className="h-3.5 w-3.5" />}
              onClick={() => printAdminMonitoringReportPdf(bundle)}
            >
              Cetak / Simpan PDF A4
            </Button>
          </Card>
        </div>
      )}

      {/* ==================== SECTION: PENGATURAN & PROFIL ADMIN ==================== */}
      {section === 'settings' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="p-5 space-y-4">
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#EAF4EE] text-[#174C38]">
                <User className="h-6 w-6" />
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-base font-bold text-[#18231D] truncate">
                  {typeof user?.user_metadata?.full_name === 'string' &&
                  user.user_metadata.full_name.trim()
                    ? user.user_metadata.full_name.trim()
                    : 'Petugas Dinas Pertanian / PPL'}
                </h2>
                <p className="text-xs text-[#5E6D64] truncate">
                  {user?.email ?? 'dinas@panenpulse.id'}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-[#E6E8E3] bg-[#F6F7F4] p-3.5 space-y-1.5 text-xs">
              <p className="text-[#5E6D64]">
                Peran:{' '}
                <strong className="text-[#174C38]">
                  Dinas / Badan Pertanian (PPL)
                </strong>
              </p>
              <p className="text-[#5E6D64]">
                Wilayah Kerja:{' '}
                <strong className="text-[#174C38]">{effectiveRegion}</strong>
              </p>
              <p className="text-[#5E6D64]">
                Mode:{' '}
                <strong className="text-[#18231D]">
                  {isDemo
                    ? 'Demo Dinas Lokal (Sandbox)'
                    : 'Produksi Supabase RLS + Realtime'}
                </strong>
              </p>
            </div>

            {isDemo && demoAgencies.length > 0 && (
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#18231D]">
                  Ganti Wilayah Unit Dinas Demo (untuk Uji Coba)
                </label>
                <select
                  value={effectiveRegion}
                  onChange={(e) => {
                    setDemoAdminRegion(e.target.value);
                    setFeedbackBanner({
                      type: 'success',
                      message: `Wilayah kerja Demo Dinas diubah ke ${e.target.value}.`,
                    });
                  }}
                  className="w-full rounded-xl border border-[#DCE5DF] bg-white px-3 py-2 text-xs font-semibold text-[#174C38] focus:border-[#174C38] focus:outline-none"
                >
                  <option value={ALL_REGIONS_LABEL}>
                    {ALL_REGIONS_LABEL} (Nasional)
                  </option>
                  {demoAgencies.map((agency) => (
                    <option key={agency.id} value={agency.region}>
                      {agency.agencyName} ({agency.region})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <Button
              type="button"
              variant="danger"
              size="sm"
              leftIcon={<LogOut className="h-4 w-4" />}
              onClick={async () => {
                await signOut();
                navigate('/admin/login', { replace: true });
              }}
            >
              Keluar dari Portal Admin
            </Button>
          </Card>

          <Card className="p-5 space-y-4">
            <div>
              <h2 className="font-display text-base font-bold text-[#18231D]">
                Tema Tampilan Portal Dinas / PPL
              </h2>
              <p className="mt-0.5 text-xs text-[#5E6D64]">
                Pilih tema terang atau gelap (Forest Obsidian) sesuai kenyamanan
                ruang kerja Anda.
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

      {/* ==================== MODAL: KURASI DIAGNOSIS ==================== */}
      <ResponsiveModal
        open={Boolean(reviewModalItem)}
        onClose={() => setReviewModalItem(null)}
        title="Kurasi Hasil Scan AI"
        subtitle={
          reviewModalItem
            ? `Prediksi awal: ${DISEASE_GUIDES[reviewModalItem.predictedClass].indonesianName} (${formatConfidencePercent(reviewModalItem.confidence)})`
            : undefined
        }
      >
        {reviewModalItem && (
          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#18231D]">
                Keputusan Kurator
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'approved', label: 'Setujui', icon: CheckCircle2 },
                    { id: 'corrected', label: 'Koreksi', icon: Edit3 },
                    { id: 'rejected', label: 'Tolak', icon: XCircle },
                  ] as const
                ).map((opt) => {
                  const Icon = opt.icon;
                  const selected = reviewFormStatus === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setReviewFormStatus(opt.id)}
                      className={cn(
                        'flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer transition-colors',
                        selected
                          ? 'border-[#174C38] bg-[#174C38] text-white'
                          : 'border-[#DCE5DF] bg-white text-[#4E5E55]'
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {reviewFormStatus !== 'rejected' && (
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#18231D]">
                  Label Kelas Terverifikasi
                </label>
                <select
                  value={reviewFormClass}
                  onChange={(e) =>
                    setReviewFormClass(e.target.value as TomatoDiseaseClass)
                  }
                  className="w-full rounded-xl border border-[#DCE5DF] bg-white px-3 py-2.5 text-xs text-[#18231D] focus:border-[#174C38] focus:outline-none"
                >
                  {TOMATO_DISEASE_CLASSES.map((cls) => (
                    <option key={cls} value={cls}>
                      {DISEASE_GUIDES[cls].indonesianName} ({cls})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#18231D]">
                Catatan Kurator / PPL (Opsional)
              </label>
              <textarea
                rows={3}
                value={reviewFormNotes}
                onChange={(e) => setReviewFormNotes(e.target.value)}
                placeholder="Mis. Foto terlalu gelap, atau gejala konsentris jelas mengarah ke Early Blight."
                className="w-full rounded-xl border border-[#DCE5DF] bg-white px-3 py-2 text-xs text-[#18231D] focus:border-[#174C38] focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setReviewModalItem(null)}
              >
                Batal
              </Button>
              <Button
                type="button"
                isLoading={savingReviewId === reviewModalItem.diagnosisId}
                onClick={() => void handleSaveReviewModal()}
              >
                Simpan Keputusan
              </Button>
            </div>
          </div>
        )}
      </ResponsiveModal>

      {/* ==================== MODAL: EDIT KATALOG PENYAKIT ==================== */}
      <ResponsiveModal
        open={Boolean(editingRec)}
        onClose={() => setEditingRec(null)}
        title={
          editingRec
            ? `Edit Katalog · ${editingRec.diseaseClass}`
            : 'Edit Katalog Penyakit'
        }
      >
        {editingRec && (
          <div className="space-y-3.5">
            <Input
              label="Judul Penyakit"
              value={recTitle}
              onChange={(e) => setRecTitle(e.target.value)}
            />
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#18231D]">
                Ringkasan Gejala
              </label>
              <textarea
                rows={3}
                value={recSummary}
                onChange={(e) => setRecSummary(e.target.value)}
                className="w-full rounded-xl border border-[#DCE5DF] bg-white px-3 py-2 text-xs text-[#18231D] focus:border-[#174C38] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#18231D]">
                Langkah Pencegahan (1 poin per baris)
              </label>
              <textarea
                rows={3}
                value={recPreventionText}
                onChange={(e) => setRecPreventionText(e.target.value)}
                className="w-full rounded-xl border border-[#DCE5DF] bg-white px-3 py-2 text-xs text-[#18231D] focus:border-[#174C38] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#18231D]">
                Langkah Penanganan Awal (1 poin per baris)
              </label>
              <textarea
                rows={3}
                value={recManagementText}
                onChange={(e) => setRecManagementText(e.target.value)}
                className="w-full rounded-xl border border-[#DCE5DF] bg-white px-3 py-2 text-xs text-[#18231D] focus:border-[#174C38] focus:outline-none"
              />
            </div>
            <Input
              label="Sumber Referensi Agronomi"
              value={recSource}
              onChange={(e) => setRecSource(e.target.value)}
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingRec(null)}
              >
                Batal
              </Button>
              <Button
                type="button"
                isLoading={savingRec}
                onClick={() => void handleSaveRec()}
              >
                Simpan Perubahan
              </Button>
            </div>
          </div>
        )}
      </ResponsiveModal>
    </div>
  );
}
