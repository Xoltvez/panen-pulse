import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  LogOut,
  Map as MapIcon,
  MapPin,
  Moon,
  ShieldAlert,
  ShieldCheck,
  Sun,
  User,
} from 'lucide-react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { ResponsiveModal } from '@/components/ui/ResponsiveModal';
import { Skeleton } from '@/components/ui/Skeleton';
import { AdminOverviewSection } from '@/components/admin/AdminOverviewSection';
import {
  AdminAlertsSection,
  AdminCurationSection,
  AdminDiseasesSection,
  AdminFarmsSection,
  AdminReportsSection,
} from '@/components/admin/AdminSubModules';
import { IntelligencePanel } from '@/components/admin/AdminUiPrimitives';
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
import type {
  AdminBroadcastSeverity,
  AdminDiagnosisReviewItem,
  AdminReviewStatus,
  SupabaseRecommendation,
  TomatoDiseaseClass,
} from '@/types/domain';
import { cn } from '@/lib/utils';

const RegionalFarmsMap3D = lazy(() =>
  import('@/components/admin/RegionalFarmsMap3D').then((m) => ({
    default: m.RegionalFarmsMap3D,
  }))
);

const AdminCctvSatgasSection = lazy(() =>
  import('@/components/admin/AdminCctvSatgasSection').then((m) => ({
    default: m.AdminCctvSatgasSection,
  }))
);

export type AdminSection =
  | 'overview'
  | 'map'
  | 'cctv'
  | 'farms'
  | 'curation'
  | 'alerts'
  | 'diseases'
  | 'reports'
  | 'settings';

const SECTION_META: Record<AdminSection, { title: string; subtitle: string }> =
  {
    overview: {
      title: 'Agricultural Intelligence Center',
      subtitle:
        'Pusat pemantauan kesehatan tanaman, kondisi perkebunan, dan sistem peringatan dini berbasis kecerdasan buatan.',
    },
    map: {
      title: 'Peta 3D Wilayah Kebun',
      subtitle:
        'Visualisasi spasial 3D sebaran kebun tomat dalam wilayah kerja Dinas Pertanian.',
    },
    cctv: {
      title: 'CCTV Monitoring & Satgas AI',
      subtitle:
        'Pantauan visual greenhouse dengan overlay analitik spasial, kontrol PTZ, dan inferensi AI Satgas otomatis.',
    },
    farms: {
      title: 'Data Kebun & Wilayah',
      subtitle:
        'Direktori aset kebun terdaftar lintas petani, rasio kesehatan daun, dan pembacaan cuaca terakhir untuk prioritas PPL.',
    },
    curation: {
      title: 'Pusat Verifikasi & Kurasi AI',
      subtitle:
        'Validasi Human-in-the-Loop hasil skrining AI petani sebelum digunakan dalam rekap resmi dan dataset retraining.',
    },
    alerts: {
      title: 'Pusat Peringatan Dini',
      subtitle:
        'Kelola dan distribusikan peringatan wabah penyakit atau cuaca ekstrem secara real-time ke Dashboard Petani.',
    },
    diseases: {
      title: 'Pusat Pengetahuan Penyakit',
      subtitle:
        'Katalog ilmiah 6 kelas daun tomat lengkap dengan gejala, pencegahan, penanganan awal, dan referensi bahan aktif.',
    },
    reports: {
      title: 'Laporan & Intelijen Dataset',
      subtitle:
        'Pratinjau laporan resmi Dinas Pertanian, cetak dokumen PDF A4, dan ekspor dataset terkurasi (CSV/JSON).',
    },
    settings: {
      title: 'Pengaturan & Administrasi Dinas',
      subtitle:
        'Kelola profil petugas Dinas / PPL, cakupan wilayah kerja, preferensi tema, dan informasi sesi portal.',
    },
  };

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
  const demoAgencies = useMemo(
    () => (isDemo ? listDemoAgencies() : []),
    [isDemo]
  );

  const [bundle, setBundle] = useState<AdminDashboardBundle | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const [theme, setTheme] = useState<DashboardTheme>(
    () => loadUserPreferences().dashboardTheme
  );

  const [savingReviewId, setSavingReviewId] = useState<string | null>(null);
  const [savingAlert, setSavingAlert] = useState(false);
  const [busyAlertId, setBusyAlertId] = useState<string | null>(null);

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

  const curatedReadyCount = useMemo(() => {
    if (!bundle) return 0;
    return bundle.overview.approvedReviews + bundle.overview.correctedReviews;
  }, [bundle]);

  const handleQuickApprove = async (item: AdminDiagnosisReviewItem) => {
    if (!user) return;
    setSavingReviewId(item.diagnosisId);
    setFeedbackBanner(null);
    try {
      await submitDiagnosisReview({
        diagnosisId: item.diagnosisId,
        reviewStatus: 'approved',
        verifiedClass: item.predictedClass,
        reviewerNotes: 'Disetujui cepat oleh kurator Dinas / PPL.',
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

  const handleSubmitReview = async ({
    item,
    status,
    verifiedClass,
    notes,
  }: {
    item: AdminDiagnosisReviewItem;
    status: AdminReviewStatus;
    verifiedClass: TomatoDiseaseClass;
    notes: string;
  }) => {
    if (!user) return;
    setSavingReviewId(item.diagnosisId);
    setFeedbackBanner(null);
    try {
      const effectiveVerified = status === 'rejected' ? null : verifiedClass;
      const effectiveStatus: AdminReviewStatus =
        status === 'approved' &&
        effectiveVerified &&
        effectiveVerified !== item.predictedClass
          ? 'corrected'
          : status;

      await submitDiagnosisReview({
        diagnosisId: item.diagnosisId,
        reviewStatus: effectiveStatus,
        verifiedClass: effectiveVerified,
        reviewerNotes: notes,
        reviewerId: user.id,
      });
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

  const handleCreateBroadcast = async (payload: {
    title: string;
    targetRegion: string;
    severity: AdminBroadcastSeverity;
    message: string;
  }): Promise<boolean> => {
    if (!user) return false;
    setSavingAlert(true);
    setFeedbackBanner(null);
    try {
      await createBroadcastAlert({
        ...payload,
        createdBy: user.id,
      });
      await loadData();
      setFeedbackBanner({
        type: 'success',
        message:
          'Peringatan dini berhasil diterbitkan dan otomatis aktif di Dashboard Petani.',
      });
      return true;
    } catch (err) {
      setFeedbackBanner({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Gagal menerbitkan peringatan dini.',
      });
      return false;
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

  const meta = SECTION_META[section];

  return (
    <div
      className={cn(
        'min-w-0',
        section === 'farms' || section === 'cctv'
          ? 'space-y-3.5 lg:space-y-0 lg:flex lg:flex-1 lg:min-h-0 lg:flex-col lg:gap-3.5 lg:overflow-hidden'
          : 'space-y-5'
      )}
    >
      {/* Clean Swiss Editorial Sub-Section Header directly on the canvas (zero bulky flat box or recycled farmer banner) */}
      {section !== 'overview' && section !== 'map' && section !== 'cctv' && (
        <div className="flex flex-col gap-2.5 shrink-0 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-[#1D8A55]">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#229B69]" />
              <span>Wilayah Kerja · {effectiveRegion}</span>
            </div>
            <h1
              className={cn(
                'mt-0.5 font-display font-bold tracking-tight text-[#102C20]',
                section === 'farms'
                  ? 'text-xl sm:text-2xl'
                  : 'text-2xl sm:text-[28px]'
              )}
            >
              {meta.title}
            </h1>
            {section !== 'farms' && (
              <p className="mt-1 max-w-2xl text-xs sm:text-[13.5px] leading-relaxed text-[#5B6C63]">
                {meta.subtitle}
              </p>
            )}
          </div>

          {section === 'farms' && (
            <Link to="/admin/map" className="shrink-0">
              <Button
                type="button"
                size="sm"
                className="rounded-full px-4 shadow-[0_10px_24px_-8px_rgba(23,76,56,0.48)]"
                leftIcon={<MapIcon className="h-3.5 w-3.5" />}
              >
                Buka Peta Satelit 3D
              </Button>
            </Link>
          )}
        </div>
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

      {/* Loading Skeleton */}
      {isLoading && !bundle && section !== 'settings' && (
        <div className="space-y-4">
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <Skeleton className="h-28 rounded-[22px]" />
            <Skeleton className="h-28 rounded-[22px]" />
            <Skeleton className="h-28 rounded-[22px]" />
            <Skeleton className="h-28 rounded-[22px]" />
          </div>
          <Skeleton className="h-72 rounded-[24px]" />
        </div>
      )}

      {/* ==================== SECTION: PETA 3D WILAYAH ==================== */}
      {bundle && section === 'map' && (
        <Suspense
          fallback={<Skeleton className="h-[580px] w-full rounded-[26px]" />}
        >
          <RegionalFarmsMap3D
            variant="full"
            farms={bundle.farms}
            regionScope={effectiveRegion}
            overview={bundle.overview}
            activeAlertsCount={
              bundle.broadcasts.filter((b) => b.isActive).length
            }
            onOpenAlerts={() => navigate('/admin/alerts')}
            onOpenCuration={() => navigate('/admin/curation')}
          />
        </Suspense>
      )}

      {/* ==================== SECTION: CCTV & SATGAS AI ==================== */}
      {bundle && section === 'cctv' && (
        <Suspense
          fallback={<Skeleton className="h-[580px] w-full rounded-[26px]" />}
        >
          <AdminCctvSatgasSection
            bundle={bundle}
            effectiveRegion={effectiveRegion}
            onDispatchAlert={handleCreateBroadcast}
          />
        </Suspense>
      )}

      {/* ==================== SECTION: OVERVIEW GLOBAL ==================== */}
      {bundle && section === 'overview' && (
        <AdminOverviewSection
          bundle={bundle}
          effectiveRegion={effectiveRegion}
          onPrintPdf={() => printAdminMonitoringReportPdf(bundle)}
        />
      )}

      {/* ==================== SECTION: DATA KEBUN & WILAYAH ==================== */}
      {bundle && section === 'farms' && (
        <AdminFarmsSection
          farms={bundle.farms}
          effectiveRegion={effectiveRegion}
          onExportCsv={(filtered) => {
            const count = exportFarmsDirectoryCsv(filtered);
            setFeedbackBanner({
              type: 'success',
              message: `Rekap ${count} kebun berhasil diunduh (CSV).`,
            });
          }}
        />
      )}

      {/* ==================== SECTION: KURASI SCAN AI ==================== */}
      {bundle && section === 'curation' && (
        <AdminCurationSection
          reviews={bundle.reviews}
          savingReviewId={savingReviewId}
          onQuickApprove={handleQuickApprove}
          onSubmitReview={handleSubmitReview}
        />
      )}

      {/* ==================== SECTION: PERINGATAN DINI ==================== */}
      {bundle && section === 'alerts' && (
        <AdminAlertsSection
          broadcasts={bundle.broadcasts}
          effectiveRegion={effectiveRegion}
          isRegionLocked={isRegionLocked}
          savingAlert={savingAlert}
          busyAlertId={busyAlertId}
          onCreate={handleCreateBroadcast}
          onToggle={handleToggleBroadcast}
          onDelete={handleDeleteBroadcast}
        />
      )}

      {/* ==================== SECTION: KATALOG PENYAKIT ==================== */}
      {bundle && section === 'diseases' && (
        <AdminDiseasesSection
          recommendations={bundle.recommendations}
          diseaseDistribution={bundle.overview.diseaseDistribution}
          onEdit={openRecEditor}
        />
      )}

      {/* ==================== SECTION: LAPORAN & DATASET ==================== */}
      {bundle && section === 'reports' && (
        <AdminReportsSection
          bundle={bundle}
          effectiveRegion={effectiveRegion}
          curatedReadyCount={curatedReadyCount}
          onExportCuratedCsv={() => {
            const n = exportCuratedDatasetCsv(bundle.reviews);
            setFeedbackBanner({
              type: 'success',
              message: `Dataset terkurasi (${n} baris) diunduh dalam format CSV.`,
            });
          }}
          onExportCuratedJson={() => {
            const n = exportCuratedDatasetJson(bundle.reviews);
            setFeedbackBanner({
              type: 'success',
              message: `Dataset terkurasi (${n} sampel) diunduh dalam format JSON.`,
            });
          }}
          onExportFarmsCsv={() => {
            const n = exportFarmsDirectoryCsv(bundle.farms);
            setFeedbackBanner({
              type: 'success',
              message: `Rekap ${n} kebun berhasil diunduh (CSV).`,
            });
          }}
          onPrintPdf={() => printAdminMonitoringReportPdf(bundle)}
        />
      )}

      {/* ==================== SECTION: PENGATURAN & ADMINISTRASI ==================== */}
      {section === 'settings' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <IntelligencePanel
            title="Profil & Wilayah Kerja Petugas"
            description="Identitas akun Dinas Pertanian / PPL serta konfigurasi cakupan wilayah."
            icon={User}
            iconTone="forest"
          >
            <div className="space-y-4">
              <div className="rounded-2xl border border-[#E5ECE6] bg-[#F8FAF8] p-4 space-y-1.5 text-xs">
                <p className="text-[#5E6D64]">
                  Nama Petugas:{' '}
                  <strong className="text-[#18231E]">
                    {typeof user?.user_metadata?.full_name === 'string' &&
                    user.user_metadata.full_name.trim()
                      ? user.user_metadata.full_name.trim()
                      : 'Petugas Dinas Pertanian / PPL'}
                  </strong>
                </p>
                <p className="text-[#5E6D64]">
                  Email:{' '}
                  <strong className="text-[#18231E]">
                    {user?.email ?? 'dinas@panenpulse.id'}
                  </strong>
                </p>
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
                  Lingkungan:{' '}
                  <strong className="text-[#18231E]">
                    {isDemo
                      ? 'Demo Dinas Lokal (Sandbox)'
                      : 'Produksi Supabase RLS + Realtime'}
                  </strong>
                </p>
              </div>

              {isDemo && demoAgencies.length > 0 && (
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#18231E]">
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
                    className="w-full rounded-xl border border-[#DCE5DA] bg-white px-3 py-2 text-xs font-semibold text-[#174C38] focus:border-[#174C38] focus:outline-none"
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
                Keluar dari Portal Dinas / PPL
              </Button>
            </div>
          </IntelligencePanel>

          <div className="space-y-4">
            <IntelligencePanel
              title="Tema Tampilan Portal"
              description="Selaras secara bawaan dengan palet terang Dashboard Petani; tersedia opsi mode gelap."
              icon={Sun}
              iconTone="emerald"
            >
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => handleThemeChange('light')}
                  className={cn(
                    'flex items-center justify-center gap-2 rounded-2xl border p-3.5 text-xs font-semibold transition-all cursor-pointer',
                    theme === 'light'
                      ? 'border-[#174C38] bg-[#EAF4EE] text-[#174C38]'
                      : 'border-[#DCE5DA] bg-[#F6F8F5] text-[#5E6D64]'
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
                      : 'border-[#DCE5DA] bg-[#F6F8F5] text-[#5E6D64]'
                  )}
                >
                  <Moon className="h-4 w-4" />
                  <span>Tema Gelap</span>
                </button>
              </div>
            </IntelligencePanel>

            <IntelligencePanel
              title="Informasi Sistem & Keamanan"
              description="Status integrasi modul operasional PANENPULSE 2.0."
              icon={ShieldCheck}
              iconTone="forest"
            >
              <div className="space-y-2 text-xs text-[#5E6D64]">
                <div className="flex items-center justify-between rounded-xl bg-[#F7FAF7] px-3.5 py-2">
                  <span>Mesin Inferensi AI</span>
                  <strong className="text-[#18231E]">
                    MobileNetV3Small · ONNX Web
                  </strong>
                </div>
                <div className="flex items-center justify-between rounded-xl bg-[#F7FAF7] px-3.5 py-2">
                  <span>Sumber Cuaca Lapangan</span>
                  <strong className="text-[#18231E]">BMKG Open Data</strong>
                </div>
                <div className="flex items-center justify-between rounded-xl bg-[#F7FAF7] px-3.5 py-2">
                  <span>Isolasi Hak Akses</span>
                  <strong className="text-[#174C38]">
                    3 Portal Terpisah (RLS)
                  </strong>
                </div>
              </div>
            </IntelligencePanel>
          </div>
        </div>
      )}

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
