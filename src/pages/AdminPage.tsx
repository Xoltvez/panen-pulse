import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  CheckCircle2,
  ClipboardCheck,
  Cpu,
  Edit3,
  LogOut,
  MapPin,
  Moon,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sprout,
  Sun,
  Users,
  XCircle,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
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
import { useAuth } from '@/hooks/useAuth';
import {
  fetchAdminDashboardData,
  saveModelVersionNotes,
  saveRecommendationEntry,
  submitDiagnosisReview,
  updateFarmerRole,
  type AdminDashboardBundle,
} from '@/services/adminService';
import {
  loadUserPreferences,
  saveUserPreferences,
  type DashboardTheme,
} from '@/services/userPreferences';
import {
  TOMATO_DISEASE_CLASSES,
  type AdminDiagnosisReviewItem,
  type AdminReviewStatus,
  type ModelVersionRecord,
  type SupabaseRecommendation,
  type TomatoDiseaseClass,
  type UserRole,
} from '@/types/domain';
import {
  cn,
  formatConfidencePercent,
  formatIndonesianDate,
} from '@/lib/utils';

export type AdminSection =
  | 'overview'
  | 'curation'
  | 'diseases'
  | 'models'
  | 'users'
  | 'settings';

const SECTION_META: Record<
  AdminSection,
  { title: string; subtitle: string }
> = {
  overview: {
    title: 'Overview Global',
    subtitle:
      'Ringkasan ekosistem kebun, distribusi penyakit daun, tren pemindaian, dan status kurasi AI.',
  },
  curation: {
    title: 'Kurasi Scan AI',
    subtitle:
      'Validasi Human-in-the-Loop hasil pemindaian petani untuk menjaga kualitas dataset pelatihan ulang.',
  },
  diseases: {
    title: 'Katalog Penyakit',
    subtitle:
      'Kelola panduan gejala, langkah pencegahan, penanganan awal, dan referensi agronomi 6 kelas daun tomat.',
  },
  models: {
    title: 'Model AI',
    subtitle:
      'Pantau registri model ONNX on-device, metrik evaluasi terukur, dan catatan rilis versi.',
  },
  users: {
    title: 'Pengguna & Peran',
    subtitle:
      'Kelola daftar akun petani dan administrator dengan isolasi Row Level Security (RLS).',
  },
  settings: {
    title: 'Pengaturan Admin',
    subtitle:
      'Atur tema tampilan Portal Admin, informasi sesi administrator, dan status konfigurasi database.',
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

export function AdminAccessGate() {
  const { user, isDemo, signInAsDemoAdmin, signOut } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F3F4F1] p-4">
      <Card className="w-full max-w-md p-6 sm:p-8 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EAF4EE] text-[#174C38]">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <h1 className="mt-4 font-display text-xl font-bold text-[#18231D]">
          {!user ? 'Portal Khusus Administrator' : 'Akses Ditolak (Khusus Admin)'}
        </h1>
        <p className="mx-auto mt-2 text-xs sm:text-sm leading-relaxed text-[#5E6D64]">
          {!user
            ? 'Portal Admin PANENPULSE terpisah dari Dashboard Petani. Masuk menggunakan akun Administrator untuk mengelola monitoring global, kurasi AI, katalog penyakit, dan pengguna.'
            : 'Akun Anda saat ini masuk sebagai Petani. Hak akses Portal Petani dan Portal Admin dipisahkan secara ketat demi keamanan data.'}
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          {!user ? (
            <>
              <Button
                type="button"
                className="w-full"
                onClick={() => navigate('/login?redirect=/admin')}
              >
                Masuk Akun Admin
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
                Masuk Demo Admin (1-Klik)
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
              <Link to="/dashboard">
                <Button type="button" className="w-full">
                  Kembali ke Dashboard Petani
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
                  Keluar Petani &amp; Masuk Demo Admin
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={async () => {
                    await signOut();
                    navigate('/login?redirect=/admin', { replace: true });
                  }}
                >
                  Keluar &amp; Login Akun Admin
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
  const { user, isAdmin, isDemo, signOut } = useAuth();
  const navigate = useNavigate();

  const [bundle, setBundle] = useState<AdminDashboardBundle | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Theme preference for /admin/settings
  const [theme, setTheme] = useState<DashboardTheme>(
    () => loadUserPreferences().dashboardTheme
  );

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

  // Model notes editor & user search state
  const [editingModel, setEditingModel] = useState<ModelVersionRecord | null>(
    null
  );
  const [modelNotesDraft, setModelNotesDraft] = useState('');
  const [savingModel, setSavingModel] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [updatingRoleId, setUpdatingRoleId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!isAdmin) return;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const data = await fetchAdminDashboardData();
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
  }, [isAdmin]);

  useEffect(() => {
    if (isAdmin) {
      void loadData();
    }
  }, [isAdmin, loadData]);

  useEffect(() => {
    setFeedbackBanner(null);
  }, [section]);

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

  const filteredFarmers = useMemo(() => {
    if (!bundle) return [];
    const q = userSearch.trim().toLowerCase();
    if (!q) return bundle.farmers;
    return bundle.farmers.filter(
      (f) =>
        f.fullName.toLowerCase().includes(q) ||
        f.defaultLocation.toLowerCase().includes(q) ||
        f.role.toLowerCase().includes(q)
    );
  }, [bundle, userSearch]);

  const chartDistributionData = useMemo(() => {
    if (!bundle) return [];
    return bundle.overview.diseaseDistribution.map((entry) => ({
      name: entry.diseaseClass === 'Healthy' ? 'Sehat' : entry.diseaseClass,
      jumlah: entry.count,
    }));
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

  const handleSaveModelNotes = async () => {
    if (!editingModel) return;
    setSavingModel(true);
    setFeedbackBanner(null);
    try {
      await saveModelVersionNotes({
        id: editingModel.id,
        notes: modelNotesDraft,
      });
      setEditingModel(null);
      await loadData();
      setFeedbackBanner({
        type: 'success',
        message: `Catatan rilis model ${editingModel.version} berhasil diperbarui.`,
      });
    } catch (err) {
      setFeedbackBanner({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Gagal memperbarui catatan model.',
      });
    } finally {
      setSavingModel(false);
    }
  };

  const handleToggleRole = async (farmerId: string, currentRole: UserRole) => {
    if (!user) return;
    const nextRole: UserRole = currentRole === 'admin' ? 'farmer' : 'admin';
    setUpdatingRoleId(farmerId);
    setFeedbackBanner(null);
    try {
      await updateFarmerRole({
        farmerId,
        nextRole,
        currentUserId: user.id,
      });
      await loadData();
      setFeedbackBanner({
        type: 'success',
        message: `Peran pengguna berhasil diubah menjadi ${nextRole === 'admin' ? 'Admin' : 'Petani'}.`,
      });
    } catch (err) {
      setFeedbackBanner({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Gagal memperbarui peran.',
      });
    } finally {
      setUpdatingRoleId(null);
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
      {/* Section Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#18231D]">
              {meta.title}
            </h1>
            <Badge tone={bundle?.mode === 'demo' || isDemo ? 'warning' : 'healthy'}>
              {bundle?.mode === 'demo' || isDemo
                ? 'Mode Demo Admin'
                : 'Supabase RLS Aktif'}
            </Badge>
          </div>
          <p className="mt-1 text-xs sm:text-sm text-[#5E6D64]">
            {meta.subtitle}
          </p>
        </div>

        {section !== 'settings' && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void loadData()}
              isLoading={isLoading}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Segarkan Data</span>
            </Button>
          </div>
        )}
      </div>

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
        <Alert
          tone={feedbackBanner.type === 'success' ? 'healthy' : 'danger'}
        >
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

      {/* ==================== SECTION: OVERVIEW GLOBAL ==================== */}
      {bundle && section === 'overview' && (
        <div className="space-y-5">
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#5E6D64]">
                  Total Pengguna
                </span>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF4EE] text-[#174C38]">
                  <Users className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-2 font-display text-2xl font-bold text-[#18231D]">
                {bundle.overview.totalFarmers}
              </p>
              <p className="mt-1 text-[11px] text-[#5E6D64]">
                {bundle.overview.totalAdmins} admin ·{' '}
                {Math.max(
                  0,
                  bundle.overview.totalFarmers - bundle.overview.totalAdmins
                )}{' '}
                petani
              </p>
            </Card>

            <Card className="p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#5E6D64]">
                  Kebun Terdaftar
                </span>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF4EE] text-[#174C38]">
                  <Sprout className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-2 font-display text-2xl font-bold text-[#18231D]">
                {bundle.overview.totalFarms}
              </p>
              <p className="mt-1 text-[11px] text-[#5E6D64]">
                Tersebar di {bundle.overview.topLocations.length} lokasi terdata
              </p>
            </Card>

            <Card className="p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#5E6D64]">
                  Total Scan AI
                </span>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF4EE] text-[#174C38]">
                  <Activity className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-2 font-display text-2xl font-bold text-[#18231D]">
                {bundle.overview.totalDiagnoses}
              </p>
              <p className="mt-1 text-[11px] text-[#5E6D64]">
                {bundle.overview.healthyDiagnoses} sehat ·{' '}
                {bundle.overview.diseasedDiagnoses} bergejala
              </p>
            </Card>

            <Card className="p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#5E6D64]">
                  Antrean Kurasi
                </span>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#92400E]">
                  <ClipboardCheck className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-2 font-display text-2xl font-bold text-[#18231D]">
                {bundle.overview.pendingReviews}
              </p>
              <p className="mt-1 text-[11px] text-[#5E6D64]">
                {bundle.overview.uncertainDiagnoses} keyakinan rendah (&lt;60%)
              </p>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="p-5">
              <div className="mb-3">
                <h2 className="font-display text-sm font-bold text-[#18231D]">
                  Distribusi 6 Kelas Daun Global
                </h2>
                <p className="text-[11px] text-[#5E6D64]">
                  Menggunakan label terverifikasi kurator bila sudah dikoreksi
                </p>
              </div>
              {bundle.overview.totalDiagnoses === 0 ? (
                <div className="flex h-56 flex-col items-center justify-center rounded-2xl border border-dashed border-[#DCE5DF] bg-[#F6F7F4] p-4 text-center">
                  <p className="text-xs font-semibold text-[#18231D]">
                    Belum ada riwayat scan AI tercatat
                  </p>
                  <p className="mt-1 max-w-xs text-[11px] text-[#5E6D64]">
                    Grafik sebaran penyakit akan terisi otomatis saat petani
                    melakukan dan menyimpan hasil pemindaian daun.
                  </p>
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
                        fill="#174C38"
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>

            <Card className="p-5">
              <div className="mb-3">
                <h2 className="font-display text-sm font-bold text-[#18231D]">
                  Tren Pemindaian Harian (14 Hari Terakhir)
                </h2>
                <p className="text-[11px] text-[#5E6D64]">
                  Perbandingan daun sehat vs terindikasi gejala penyakit
                </p>
              </div>
              {bundle.overview.dailyTrend.length === 0 ? (
                <div className="flex h-56 flex-col items-center justify-center rounded-2xl border border-dashed border-[#DCE5DF] bg-[#F6F7F4] p-4 text-center">
                  <p className="text-xs font-semibold text-[#18231D]">
                    Tren harian akan muncul otomatis setelah scan pertama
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
                        stroke="#1D7A52"
                        fill="#1D7A52"
                        fillOpacity={0.18}
                      />
                      <Area
                        type="monotone"
                        dataKey="diseased"
                        name="Bergejala"
                        stroke="#D97706"
                        fill="#D97706"
                        fillOpacity={0.18}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="p-5">
              <div className="mb-3 flex items-center gap-2">
                <MapPin className="h-4 w-4 text-[#174C38]" />
                <h2 className="font-display text-sm font-bold text-[#18231D]">
                  Radar Wilayah Kebun &amp; Temuan Gejala
                </h2>
              </div>
              {bundle.overview.topLocations.length === 0 ? (
                <p className="text-xs text-[#5E6D64]">
                  Belum ada lokasi kebun terdaftar.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {bundle.overview.topLocations.map((loc) => (
                    <div
                      key={loc.location}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-[#E6E8E3] bg-[#F6F7F4] px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-[#18231D]">
                          {loc.location}
                        </p>
                        <p className="text-[11px] text-[#5E6D64]">
                          {loc.farms} kebun terdaftar
                        </p>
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

            <Card className="p-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-[#174C38]" />
                  <h2 className="font-display text-sm font-bold text-[#18231D]">
                    Status Kurasi Human-in-the-Loop
                  </h2>
                </div>
                <Link
                  to="/admin/curation"
                  className="text-xs font-semibold text-[#174C38] hover:underline"
                >
                  Buka Antrean
                </Link>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-2xl border border-[#E6E8E3] bg-[#F6F7F4] p-3">
                  <p className="text-[11px] text-[#5E6D64]">Menunggu Review</p>
                  <p className="mt-1 font-display text-xl font-bold text-[#18231D]">
                    {bundle.overview.pendingReviews}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#E6E8E3] bg-[#F6F7F4] p-3">
                  <p className="text-[11px] text-[#5E6D64]">Disetujui</p>
                  <p className="mt-1 font-display text-xl font-bold text-[#174C38]">
                    {bundle.overview.approvedReviews}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#E6E8E3] bg-[#F6F7F4] p-3">
                  <p className="text-[11px] text-[#5E6D64]">Dikoreksi Ahli</p>
                  <p className="mt-1 font-display text-xl font-bold text-[#B45309]">
                    {bundle.overview.correctedReviews}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#E6E8E3] bg-[#F6F7F4] p-3">
                  <p className="text-[11px] text-[#5E6D64]">Sampel Ditolak</p>
                  <p className="mt-1 font-display text-xl font-bold text-[#B91C1C]">
                    {bundle.overview.rejectedReviews}
                  </p>
                </div>
              </div>
            </Card>
          </div>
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
                  ? 'Antrean ini hanya menampilkan hasil inferensi AI nyata dari akun petani. Begitu petani menyimpan hasil pemindaian daun, sampel akan otomatis masuk ke sini untuk diverifikasi kurator.'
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
                            onClick={() => void handleQuickApprove(item)}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5 text-[#174C38]" />
                            <span>Setujui</span>
                          </Button>
                        )}
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => openReviewModal(item)}
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          <span>Tinjau / Koreksi</span>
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
                    onClick={() => openRecEditor(rec)}
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    <span>Edit</span>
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

      {/* ==================== SECTION: MODEL AI ==================== */}
      {bundle && section === 'models' && (
        <Card className="p-5">
          <div className="mb-4 flex items-center gap-2">
            <Cpu className="h-4 w-4 text-[#174C38]" />
            <h2 className="font-display text-base font-bold text-[#18231D]">
              Registri Versi Model AI (<code>model_versions</code>)
            </h2>
          </div>
          <div className="space-y-3">
            {bundle.modelVersions.map((model) => (
              <div
                key={model.id}
                className="rounded-2xl border border-[#E6E8E3] bg-[#F6F7F4] p-4"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-sm font-bold text-[#18231D]">
                        {model.architecture} ({model.version})
                      </span>
                      {model.isActive && (
                        <Badge tone="healthy">Aktif Produksi</Badge>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#5E6D64]">
                      <span>
                        Input: <strong>{model.inputSize}×{model.inputSize}</strong>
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
                      <p className="pt-1 text-xs text-[#4E5E55]">
                        {model.notes}
                      </p>
                    )}
                  </div>

                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setEditingModel(model);
                      setModelNotesDraft(model.notes ?? '');
                    }}
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    <span>Edit Catatan</span>
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* ==================== SECTION: PENGGUNA & PERAN ==================== */}
      {bundle && section === 'users' && (
        <Card className="p-5">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-[#174C38]" />
              <div>
                <h2 className="font-display text-base font-bold text-[#18231D]">
                  Daftar Akun Terdaftar ({filteredFarmers.length})
                </h2>
                <p className="text-[11px] text-[#5E6D64]">
                  Hak akses <code>farmer</code> dan <code>admin</code> dipisah
                  secara ketat di level rute dan RLS
                </p>
              </div>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#718078]" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Cari nama atau lokasi..."
                className="w-full rounded-xl border border-[#DCE5DF] bg-white py-2 pl-8 pr-3 text-xs text-[#18231D] focus:border-[#174C38] focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-2.5">
            {filteredFarmers.map((farmer) => {
              const isSelf = farmer.id === user?.id;
              const isRoleBusy = updatingRoleId === farmer.id;
              return (
                <div
                  key={farmer.id}
                  className="flex flex-col gap-3 rounded-2xl border border-[#E6E8E3] bg-[#F6F7F4] p-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-semibold text-[#18231D]">
                        {farmer.fullName}
                      </p>
                      <Badge
                        tone={farmer.role === 'admin' ? 'forest' : 'neutral'}
                      >
                        {farmer.role === 'admin' ? 'Admin' : 'Petani'}
                      </Badge>
                      {isSelf && <Badge tone="info">Akun Anda</Badge>}
                    </div>
                    <p className="mt-0.5 text-xs text-[#5E6D64]">
                      {farmer.defaultLocation} · {farmer.farmCount} kebun ·{' '}
                      {farmer.diagnosisCount} scan AI
                    </p>
                  </div>

                  <div className="shrink-0">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={isSelf}
                      isLoading={isRoleBusy}
                      onClick={() =>
                        void handleToggleRole(farmer.id, farmer.role)
                      }
                    >
                      {farmer.role === 'admin'
                        ? 'Ubah ke Petani'
                        : 'Jadikan Admin'}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* ==================== SECTION: PENGATURAN ADMIN ==================== */}
      {section === 'settings' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="p-5 space-y-4">
            <div>
              <h2 className="font-display text-base font-bold text-[#18231D]">
                Tema Tampilan Portal Admin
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

          <Card className="p-5 space-y-4">
            <div>
              <h2 className="font-display text-base font-bold text-[#18231D]">
                Sesi Administrator Aktif
              </h2>
              <p className="mt-0.5 text-xs text-[#5E6D64]">
                Portal Admin berjalan terisolasi dari Portal Petani.
              </p>
            </div>
            <div className="rounded-2xl border border-[#E6E8E3] bg-[#F6F7F4] p-3.5 space-y-1 text-xs">
              <p className="text-[#5E6D64]">
                Email: <strong className="text-[#18231D]">{user?.email}</strong>
              </p>
              <p className="text-[#5E6D64]">
                Peran: <strong className="text-[#174C38]">Administrator</strong>
              </p>
              <p className="text-[#5E6D64]">
                Mode:{' '}
                <strong className="text-[#18231D]">
                  {isDemo
                    ? 'Demo Admin Lokal (Sandbox)'
                    : 'Produksi Supabase RLS'}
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
                navigate('/login', { replace: true });
              }}
            >
              Keluar dari Portal Admin
            </Button>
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

      {/* ==================== MODAL: EDIT CATATAN MODEL ==================== */}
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
    </div>
  );
}
