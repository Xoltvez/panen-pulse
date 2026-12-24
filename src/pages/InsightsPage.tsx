import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  CheckCircle2,
  CloudSun,
  Download,
  MapPin,
  RefreshCw,
  Sprout,
  TrendingUp,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from 'recharts';
import { AppShell } from '@/components/layout/AppShell';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Alert } from '@/components/ui/Alert';
import { Skeleton } from '@/components/ui/Skeleton';
import { SelectDropdown } from '@/components/ui/SelectDropdown';
import { MetricIllustration } from '@/components/ui/MetricIllustration';
import { useAuth } from '@/hooks/useAuth';
import {
  getCachedDiagnoses,
  listDiagnoses,
} from '@/services/diagnosisService';
import { getCachedFarms, listFarms } from '@/services/farmService';
import {
  getCachedWeatherRecords,
  listWeatherRecords,
} from '@/services/profileService';
import { formatShortIdDate } from '@/services/farmPlotStorage';
import {
  buildPerFarmAnalytics,
  buildPortfolioAnalytics,
  generateAiAgronomyReport,
} from '@/lib/farmAnalyticsEngine';
import { DISEASE_GUIDES } from '@/data/diseases';
import {
  TOMATO_DISEASE_CLASSES,
  type DiagnosisRecord,
  type Farm,
  type WeatherRecord,
} from '@/types/domain';
import { downloadCsv, formatIndonesianDate } from '@/lib/utils';

const STAGE_CHART_COLORS = [
  '#86EFAC',
  '#4ADE80',
  '#FACC15',
  '#22C55E',
  '#EA580C',
];

const CHART_TOOLTIP_STYLE = {
  backgroundColor: 'rgba(255, 255, 255, 0.96)',
  border: '1px solid #DCE5DA',
  borderRadius: '14px',
  boxShadow: '0 12px 28px -8px rgba(20, 38, 28, 0.14)',
  fontSize: '12px',
  color: '#18231D',
  padding: '8px 12px',
};

function HealthRing({
  percentage,
  status,
}: {
  percentage: number;
  status: 'optimal' | 'waspada' | 'kritis';
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(percentage)));
  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  const strokeColor =
    status === 'kritis'
      ? '#FCA5A5'
      : status === 'waspada'
        ? '#FCD34D'
        : '#A7F3A0';

  return (
    <div className="relative flex h-32 w-32 items-center justify-center shrink-0">
      <svg
        viewBox="0 0 120 120"
        className="h-full w-full -rotate-90"
        aria-hidden="true"
      >
        <circle
          cx="60"
          cy="60"
          r={radius}
          fill="none"
          stroke="rgba(255, 255, 255, 0.14)"
          strokeWidth="10"
        />
        <circle
          cx="60"
          cy="60"
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-all duration-700 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="font-display text-[28px] font-semibold leading-none tracking-tight text-white tabular-nums">
          {clamped}%
        </span>
        <span className="mt-1 text-[10.5px] font-medium text-white/75">
          Skor Sehat
        </span>
      </div>
    </div>
  );
}

export function InsightsPage() {
  const { user, isConfigured } = useAuth();
  const [records, setRecords] = useState<DiagnosisRecord[]>(
    () => getCachedDiagnoses(200) ?? []
  );
  const [farms, setFarms] = useState<Farm[]>(() => getCachedFarms() ?? []);
  const [weatherLogs, setWeatherLogs] = useState<WeatherRecord[]>(
    () => getCachedWeatherRecords(30) ?? []
  );
  const [selectedFarmId, setSelectedFarmId] = useState<string>('all');
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshingAi, setIsRefreshingAi] = useState(false);
  const [analysisNonce, setAnalysisNonce] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user || !isConfigured) return;
    const hasWarmCache =
      getCachedDiagnoses(200) !== undefined &&
      getCachedFarms() !== undefined &&
      getCachedWeatherRecords(30) !== undefined;
    if (!hasWarmCache) setIsLoading(true);
    Promise.all([listDiagnoses(200), listFarms(), listWeatherRecords(30)])
      .then(([diagRes, farmRes, weatherRes]) => {
        setRecords(diagRes);
        setFarms(farmRes);
        setWeatherLogs(weatherRes);
      })
      .catch((err) =>
        setError(
          err instanceof Error ? err.message : 'Gagal memuat data analitik.'
        )
      )
      .finally(() => setIsLoading(false));
  }, [user, isConfigured]);

  const filteredRecords = useMemo(() => {
    if (selectedFarmId === 'all') return records;
    return records.filter((r) => r.farmId === selectedFarmId);
  }, [records, selectedFarmId]);

  const perFarmAnalytics = useMemo(
    () => buildPerFarmAnalytics(farms, records, weatherLogs),
    [farms, records, weatherLogs]
  );

  const portfolio = useMemo(
    () =>
      buildPortfolioAnalytics(
        perFarmAnalytics,
        filteredRecords,
        weatherLogs,
        selectedFarmId
      ),
    [perFarmAnalytics, filteredRecords, weatherLogs, selectedFarmId]
  );

  const aiReport = useMemo(() => {
    void analysisNonce;
    return generateAiAgronomyReport(portfolio);
  }, [portfolio, analysisNonce]);

  const stageChartData = useMemo(
    () => [
      { fase: 'Bibit', jumlah: portfolio.stages.seedling },
      { fase: 'Vegetatif', jumlah: portfolio.stages.vegetative },
      { fase: 'Berbunga', jumlah: portfolio.stages.flowering },
      { fase: 'Berbuah', jumlah: portfolio.stages.fruiting },
      { fase: 'Siap Panen', jumlah: portfolio.stages.harvest },
    ],
    [portfolio.stages]
  );

  const classStats = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const cls of TOMATO_DISEASE_CLASSES) counts[cls] = 0;
    for (const rec of filteredRecords) {
      counts[rec.predictedClass] = (counts[rec.predictedClass] ?? 0) + 1;
    }
    return TOMATO_DISEASE_CLASSES.map((cls) => ({
      name: cls,
      jumlah: counts[cls] ?? 0,
    }));
  }, [filteredRecords]);

  const dailyTrend = useMemo(() => {
    const buckets = new Map<
      string,
      { tanggal: string; sehat: number; gejala: number }
    >();
    const ordered = [...filteredRecords].sort((a, b) =>
      a.createdAt.localeCompare(b.createdAt)
    );
    for (const rec of ordered) {
      const key = rec.createdAt.slice(0, 10);
      const label = new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'short',
      }).format(new Date(rec.createdAt));
      const existing = buckets.get(key) ?? {
        tanggal: label,
        sehat: 0,
        gejala: 0,
      };
      if (rec.predictedClass === 'Healthy') existing.sehat += 1;
      else existing.gejala += 1;
      buckets.set(key, existing);
    }
    return Array.from(buckets.values()).slice(-14);
  }, [filteredRecords]);

  const hasAnyAnalyticsData =
    farms.length > 0 || filteredRecords.length > 0 || weatherLogs.length > 0;

  const occupancyPct =
    portfolio.totalSlots > 0
      ? Math.round((portfolio.planted / portfolio.totalSlots) * 100)
      : 0;

  const readyPct =
    portfolio.planted > 0
      ? Math.round((portfolio.readyNowCount / portfolio.planted) * 100)
      : 0;

  const handleRefreshAi = () => {
    setIsRefreshingAi(true);
    window.setTimeout(() => {
      setAnalysisNonce((n) => n + 1);
      setIsRefreshingAi(false);
    }, 320);
  };

  const handleExportSummary = () => {
    if (!hasAnyAnalyticsData) return;
    const rows: Array<Array<string | number>> = [];
    for (const f of perFarmAnalytics) {
      rows.push([
        f.farm.name,
        f.farm.location,
        f.planted,
        f.totalSlots,
        `${f.healthPct}%`,
        f.healthyPlants,
        f.diseasedPlants,
        f.readyNowCount,
        f.harvestWithin30Days,
        `${f.estimatedYieldKgMin}-${f.estimatedYieldKgMax} kg`,
        f.dominantDisease ?? 'Sehat',
        f.scanCount,
      ]);
    }
    downloadCsv(
      `panenpulse_analitik_kebun_${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'Nama Kebun',
        'Lokasi',
        'Pohon Tertanam',
        'Total Petak',
        'Kesehatan Kebun',
        'Pohon Sehat',
        'Pohon Bergejala',
        'Siap Panen Sekarang',
        'Panen <= 30 Hari',
        'Estimasi Hasil (kg)',
        'Gejala Dominan',
        'Jumlah Scan AI',
      ],
      rows.length > 0
        ? rows
        : classStats.map((s) => [
            s.name,
            '-',
            0,
            0,
            '-',
            0,
            0,
            0,
            0,
            '-',
            s.name,
            s.jumlah,
          ])
    );
  };

  const statusPillClass =
    aiReport.overallStatus === 'kritis'
      ? 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]'
      : aiReport.overallStatus === 'waspada'
        ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]'
        : 'border-[#BBF7D0] bg-[#ECFDF5] text-[#15803D]';

  const statusDotClass =
    aiReport.overallStatus === 'kritis'
      ? 'bg-[#DC2626]'
      : aiReport.overallStatus === 'waspada'
        ? 'bg-[#D97706]'
        : 'bg-[#1D9A5C]';

  return (
    <AppShell
      title="Analitik Kebun"
      subtitle="Kesehatan tanaman, proyeksi panen, dan riwayat pemindaian dari data nyata kebun Anda."
      headerRight={
        user && isConfigured ? (
          <div className="flex flex-wrap items-center gap-2">
            {farms.length > 0 && (
              <SelectDropdown
                ariaLabel="Filter Analitik Kebun"
                value={selectedFarmId}
                onChange={setSelectedFarmId}
                options={[
                  { value: 'all', label: `Semua Kebun (${farms.length})` },
                  ...farms.map((f) => ({
                    value: f.id,
                    label: f.name,
                  })),
                ]}
                triggerClassName="h-10 rounded-full border border-[#DCE5DA] bg-white px-3.5 text-xs font-medium text-[#18231D] shadow-[0_2px_8px_rgba(20,38,28,0.04)]"
              />
            )}
            {hasAnyAnalyticsData && (
              <Button
                variant="outline"
                size="sm"
                className="h-10 rounded-full border-[#DCE5DA] bg-white px-4 shadow-[0_2px_8px_rgba(20,38,28,0.04)]"
                onClick={handleExportSummary}
                leftIcon={<Download className="h-3.5 w-3.5" />}
              >
                Ekspor CSV
              </Button>
            )}
          </div>
        ) : undefined
      }
    >
      {!isConfigured || !user ? (
        <Alert tone="info" title="Masuk untuk Melihat Analitik Pribadi">
          Statistik kesehatan kebun, estimasi panen, dan ringkasan agronomi
          hanya dihitung dari rekaman nyata akun Anda.{' '}
          <Link to="/login" className="font-semibold underline">
            Masuk di sini
          </Link>{' '}
          untuk membuka analitik kebun.
        </Alert>
      ) : isLoading ? (
        <div className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-12">
            <Skeleton className="h-60 rounded-[26px] lg:col-span-8" />
            <Skeleton className="h-60 rounded-[26px] lg:col-span-4" />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Skeleton className="h-32 rounded-[24px]" />
            <Skeleton className="h-32 rounded-[24px]" />
            <Skeleton className="h-32 rounded-[24px]" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Skeleton className="h-64 rounded-[24px]" />
            <Skeleton className="h-64 rounded-[24px]" />
          </div>
        </div>
      ) : error ? (
        <Alert tone="danger">{error}</Alert>
      ) : !hasAnyAnalyticsData ? (
        <Card>
          <div className="flex flex-col items-center justify-center py-14 text-center">
            <MetricIllustration kind="analytics" size="lg" />
            <h3 className="mt-4 text-base font-semibold text-[#18231D]">
              Belum Ada Data untuk Analitik
            </h3>
            <p className="mt-1 max-w-md text-xs leading-relaxed text-[#718078]">
              Tambahkan kebun di menu Kebun Saya atau simpan hasil pemindaian AI
              pertama untuk melihat ringkasan agronomi, kesehatan per kebun, dan
              estimasi jumlah panen.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <Link to="/farms">
                <Button size="sm" className="rounded-full px-5">
                  Kelola Kebun Saya
                </Button>
              </Link>
              <Link to="/diagnosis">
                <Button
                  size="sm"
                  variant="outline"
                  className="rounded-full px-5 bg-white"
                >
                  Mulai Scan Daun
                </Button>
              </Link>
            </div>
          </div>
        </Card>
      ) : (
        <div className="space-y-5">
          {/* 1. Hero Bento: Executive Agronomy Brief + Radial Health Score Tile */}
          <div className="grid gap-4 lg:grid-cols-12">
            {/* Left: Clean Editorial Agronomy Summary */}
            <Card
              padded={false}
              className="relative overflow-hidden lg:col-span-8 p-5 sm:p-6 flex flex-col justify-between gap-5"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-20 -right-16 h-56 w-56 rounded-full bg-[#1D9A5C]/[0.07] blur-3xl"
              />

              <div className="relative space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#E2EAE0] bg-[#F5F9F4]">
                      <MetricIllustration kind="analytics" size="xs" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-display text-base font-semibold tracking-tight text-[#14231B]">
                          Ringkasan Agronomi
                        </h2>
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusPillClass}`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${statusDotClass}`}
                          />
                          {aiReport.statusLabel}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs leading-snug text-[#6B7A72]">
                        {portfolio.scopeLabel} · Diperbarui{' '}
                        {formatIndonesianDate(aiReport.generatedAt)}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleRefreshAi}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE5DA] bg-[#F8FAF7] px-3.5 py-1.5 text-xs font-medium text-[#174C38] hover:border-[#B9C8BA] hover:bg-white transition-colors cursor-pointer"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${isRefreshingAi ? 'animate-spin' : ''}`}
                    />
                    <span>Perbarui</span>
                  </button>
                </div>

                <div className="space-y-2">
                  <p className="font-display text-lg sm:text-[20px] font-semibold leading-snug tracking-tight text-[#14231B]">
                    {aiReport.headline}
                  </p>
                  <p className="text-[13px] sm:text-[13.5px] leading-relaxed text-[#526058]">
                    {aiReport.executiveSummary}
                  </p>
                </div>

                {aiReport.keyFindings.length > 0 && (
                  <div className="rounded-2xl border border-[#E4ECE2] bg-[#F7FAF6] p-4 space-y-2.5">
                    <p className="text-xs font-semibold text-[#174C38]">
                      Temuan utama dari data kebun
                    </p>
                    <ul className="space-y-2 text-[12.5px] leading-relaxed text-[#3E4C44]">
                      {aiReport.keyFindings.map((finding) => (
                        <li key={finding} className="flex items-start gap-2.5">
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#1D9A5C]" />
                          <span>{finding}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </Card>

            {/* Right: Signature Forest-Emerald Health Ring Card */}
            <Card
              tone="green"
              padded={false}
              className="relative overflow-hidden lg:col-span-4 p-5 sm:p-6 bg-gradient-to-br from-[#133A2B] via-[#174C38] to-[#1D6346] flex flex-col justify-between gap-5"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-12 -right-12 h-40 w-40 rounded-full bg-[#B8E986]/15 blur-2xl"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-16 -left-10 h-40 w-40 rounded-full bg-black/20 blur-2xl"
              />

              <div className="relative flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-medium text-white/75">
                    Kesehatan Tanaman
                  </p>
                  <p className="mt-0.5 font-display text-base font-semibold text-white">
                    Indeks Kebun Aktif
                  </p>
                </div>
                <span className="rounded-full border border-white/18 bg-white/10 px-2.5 py-1 text-[11px] font-medium text-white/90 tabular-nums">
                  {portfolio.planted > 0
                    ? `${portfolio.planted}/${portfolio.totalSlots} petak`
                    : `${portfolio.scanTotal} scan`}
                </span>
              </div>

              <div className="relative flex flex-col items-center justify-center py-1">
                <HealthRing
                  percentage={portfolio.healthPct}
                  status={aiReport.overallStatus}
                />
              </div>

              <div className="relative space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-2xl border border-white/14 bg-white/[0.08] px-3 py-2.5 backdrop-blur-xs">
                    <p className="text-[11px] text-white/70">Tanaman Sehat</p>
                    <p className="mt-0.5 font-display text-lg font-semibold text-white tabular-nums">
                      {portfolio.planted > 0
                        ? portfolio.healthyPlants
                        : portfolio.scanHealthy}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-white/14 bg-white/[0.08] px-3 py-2.5 backdrop-blur-xs">
                    <p className="text-[11px] text-white/70">Bergejala</p>
                    <p className="mt-0.5 font-display text-lg font-semibold text-white tabular-nums">
                      {portfolio.planted > 0
                        ? portfolio.diseasedPlants
                        : portfolio.scanDiseased}
                    </p>
                  </div>
                </div>

                {portfolio.totalSlots > 0 && (
                  <div>
                    <div className="mb-1 flex items-center justify-between text-[11px] text-white/75">
                      <span>Okupansi petak tanam</span>
                      <span className="font-semibold text-white tabular-nums">
                        {occupancyPct}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                      <div
                        className="h-full rounded-full bg-[#B8E986] transition-all duration-500"
                        style={{ width: `${occupancyPct}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            </Card>
          </div>

          {/* 2. Priority Action Recommendations */}
          {aiReport.actionRecommendations.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between px-0.5">
                <h3 className="text-sm font-semibold text-[#18231D]">
                  Langkah prioritas yang disarankan
                </h3>
                <span className="text-xs text-[#6B7A72] tabular-nums">
                  {aiReport.actionRecommendations.length} rekomendasi
                </span>
              </div>

              <div
                className={`grid gap-3 ${
                  aiReport.actionRecommendations.length === 1
                    ? 'grid-cols-1'
                    : aiReport.actionRecommendations.length === 2
                      ? 'md:grid-cols-2'
                      : 'md:grid-cols-2 lg:grid-cols-3'
                }`}
              >
                {aiReport.actionRecommendations.map((rec, idx) => (
                  <Card
                    key={rec.title}
                    interactive
                    className="p-4 sm:p-4.5 flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-start gap-3">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#EAF4EE] font-display text-xs font-semibold text-[#174C38] tabular-nums">
                        0{idx + 1}
                      </span>
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="text-[13.5px] font-semibold leading-snug text-[#18231D]">
                          {rec.title}
                        </p>
                        <p className="text-xs leading-relaxed text-[#5E6D64]">
                          {rec.detail}
                        </p>
                      </div>
                    </div>

                    {rec.linkTo && rec.linkLabel && (
                      <div className="flex justify-end pt-1">
                        <Link
                          to={rec.linkTo}
                          className="inline-flex items-center gap-1 rounded-full border border-[#DCE5DA] bg-[#F7FAF6] px-3 py-1 text-[11.5px] font-semibold text-[#174C38] hover:bg-[#174C38] hover:text-white hover:border-[#174C38] transition-colors"
                        >
                          <span>{rec.linkLabel}</span>
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    )}
                  </Card>
                ))}
              </div>
            </div>
          )}

          {/* 3. Three Supporting Metric Bento Tiles */}
          <div className="grid gap-3.5 sm:grid-cols-3">
            <Card interactive className="p-4.5 sm:p-5 flex flex-col justify-between gap-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#6B7A72]">
                    Proyeksi Pohon Panen
                  </p>
                  <p className="mt-1.5 font-display text-3xl font-semibold text-[#18231D] tabular-nums">
                    {portfolio.planted}
                    <span className="ml-1.5 text-xs font-normal text-[#718078]">
                      pohon aktif
                    </span>
                  </p>
                </div>
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#E4ECE2] bg-[#F6FAF5]">
                  <MetricIllustration kind="farm" size="xs" />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EAEFE9]">
                  <div
                    className="h-full rounded-full bg-[#1D9A5C] transition-all duration-500"
                    style={{ width: `${readyPct}%` }}
                  />
                </div>
                <p className="text-[11.5px] font-medium text-[#174C38]">
                  {portfolio.readyNowCount > 0
                    ? `${portfolio.readyNowCount} siap petik · ${portfolio.harvestWithin30Days} panen ≤ 30 hr`
                    : portfolio.nearestHarvestDays !== null &&
                        portfolio.nearestHarvestDate
                      ? `Panen terdekat ~${portfolio.nearestHarvestDays} hr (${formatShortIdDate(portfolio.nearestHarvestDate)})`
                      : 'Belum ada pohon tertanam'}
                </p>
              </div>
            </Card>

            <Card interactive className="p-4.5 sm:p-5 flex flex-col justify-between gap-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#6B7A72]">
                    Estimasi Potensi Panen
                  </p>
                  <p className="mt-1.5 font-display text-3xl font-semibold text-[#18231D] tabular-nums">
                    {portfolio.planted > 0
                      ? `${portfolio.estimatedYieldKgMin}–${portfolio.estimatedYieldKgMax}`
                      : '0'}
                    <span className="ml-1.5 text-xs font-normal text-[#718078]">
                      kg
                    </span>
                  </p>
                </div>
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#E4ECE2] bg-[#F6FAF5]">
                  <MetricIllustration kind="shield-safe" size="xs" />
                </div>
              </div>

              <p className="text-[11.5px] leading-relaxed text-[#6B7A72]">
                Indikatif 1,5–2,5 kg per pohon sehat dan otomatis menyesuaikan
                jumlah gejala.
              </p>
            </Card>

            <Card interactive className="p-4.5 sm:p-5 flex flex-col justify-between gap-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#6B7A72]">
                    Riwayat Pemindaian Daun
                  </p>
                  <p className="mt-1.5 font-display text-3xl font-semibold text-[#18231D] tabular-nums">
                    {portfolio.scanTotal}
                    <span className="ml-1.5 text-xs font-normal text-[#718078]">
                      catatan
                    </span>
                  </p>
                </div>
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#E4ECE2] bg-[#F6FAF5]">
                  <MetricIllustration kind="leaf-scan" size="xs" />
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 text-[11.5px]">
                <span className="text-[#6B7A72]">
                  {portfolio.scanHealthy} sehat · {portfolio.scanDiseased} dugaan
                  gejala
                </span>
                <Link
                  to={portfolio.scanTotal === 0 ? '/diagnosis' : '/history'}
                  className="inline-flex shrink-0 items-center gap-0.5 font-semibold text-[#174C38] hover:underline"
                >
                  <span>
                    {portfolio.scanTotal === 0 ? 'Scan baru' : 'Riwayat'}
                  </span>
                  <ArrowUpRight className="h-3 w-3" />
                </Link>
              </div>
            </Card>
          </div>

          {/* 4. Per-Farm Health & Harvest Breakdown */}
          {perFarmAnalytics.length > 0 && (
            <Card className="p-4 sm:p-6 overflow-hidden">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base sm:text-[17px] font-semibold tracking-tight text-[#18231D]">
                    Analisis Kesehatan &amp; Panen per Kebun
                  </h3>
                  <p className="mt-0.5 text-xs text-[#66766D]">
                    Bandingkan kesehatan tanaman, jumlah pohon siap panen, dan
                    gejala dominan pada masing-masing kebun Anda.
                  </p>
                </div>
                {selectedFarmId !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setSelectedFarmId('all')}
                    className="rounded-full border border-[#DCE3D9] bg-[#F7F9F6] px-3.5 py-1.5 text-xs font-semibold text-[#174C38] hover:bg-[#174C38] hover:text-white transition-colors cursor-pointer"
                  >
                    Tampilkan Semua Kebun
                  </button>
                )}
              </div>

              <div className="grid gap-3.5 md:grid-cols-2">
                {perFarmAnalytics.map((item) => {
                  const isFocused = selectedFarmId === item.farm.id;
                  const badgeTone =
                    item.status === 'kritis'
                      ? 'danger'
                      : item.status === 'waspada'
                        ? 'warning'
                        : item.status === 'optimal'
                          ? 'healthy'
                          : 'neutral';
                  const statusText =
                    item.status === 'kritis'
                      ? 'Prioritas'
                      : item.status === 'waspada'
                        ? 'Waspada'
                        : item.status === 'optimal'
                          ? 'Sehat'
                          : 'Belum Tanam';

                  return (
                    <div
                      key={item.farm.id}
                      className={`min-w-0 overflow-hidden flex flex-col justify-between rounded-2xl border p-3.5 sm:p-4.5 transition-all ${
                        isFocused
                          ? 'border-[#174C38] bg-[#F4FBF6] ring-2 ring-[#1D9A5C]/15'
                          : 'border-[#E3EAE1] bg-[#FAFBF9] hover:border-[#C7D6C8]'
                      }`}
                    >
                      <div className="min-w-0 space-y-3.5">
                        <div className="flex items-start justify-between gap-2 min-w-0">
                          <div className="min-w-0 flex-1">
                            <h4 className="text-sm font-semibold text-[#18231D] truncate">
                              {item.farm.name}
                            </h4>
                            <p className="mt-0.5 inline-flex items-center gap-1 text-[11.5px] text-[#718078] max-w-full">
                              <MapPin className="h-3 w-3 shrink-0 text-[#8A9991]" />
                              <span className="truncate">
                                {item.farm.location}
                              </span>
                            </p>
                          </div>
                          <Badge tone={badgeTone} className="shrink-0">
                            {statusText}
                          </Badge>
                        </div>

                        {/* Health Progress Bar */}
                        <div>
                          <div className="mb-1.5 flex items-center justify-between gap-2 text-[11.5px]">
                            <span className="font-medium text-[#5E6D64]">
                              Tingkat Kesehatan Kebun
                            </span>
                            <span className="font-semibold text-[#18231D] tabular-nums shrink-0">
                              {item.planted > 0 || item.scanCount > 0
                                ? `${item.healthPct}%`
                                : 'Belum ada'}
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-[#E6ECE5]">
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${
                                item.status === 'kritis'
                                  ? 'bg-[#DC2626]'
                                  : item.status === 'waspada'
                                    ? 'bg-[#D97706]'
                                    : 'bg-gradient-to-r from-[#174C38] to-[#22C55E]'
                              }`}
                              style={{
                                width: `${item.planted > 0 || item.scanCount > 0 ? item.healthPct : 0}%`,
                              }}
                            />
                          </div>
                        </div>

                        {/* Per-Farm Mini Stats */}
                        <div className="grid grid-cols-3 gap-1.5 sm:gap-2 text-center">
                          <div className="min-w-0 rounded-xl border border-[#E6EAE3] bg-white px-1.5 sm:px-2 py-2">
                            <p className="text-[10px] sm:text-[10.5px] text-[#718078] truncate">
                              Tertanam
                            </p>
                            <p className="mt-0.5 text-[11px] sm:text-xs font-semibold text-[#18231D] tabular-nums">
                              {item.planted}/{item.totalSlots}
                            </p>
                          </div>
                          <div className="min-w-0 rounded-xl border border-[#E6EAE3] bg-white px-1.5 sm:px-2 py-2">
                            <p className="text-[10px] sm:text-[10.5px] text-[#718078] truncate">
                              Bergejala
                            </p>
                            <p
                              className={`mt-0.5 text-[11px] sm:text-xs font-semibold tabular-nums ${
                                item.diseasedPlants > 0
                                  ? 'text-[#B91C1C]'
                                  : 'text-[#1D9A5C]'
                              }`}
                            >
                              {item.diseasedPlants} pohon
                            </p>
                          </div>
                          <div className="min-w-0 rounded-xl border border-[#E6EAE3] bg-white px-1.5 sm:px-2 py-2">
                            <p className="text-[10px] sm:text-[10.5px] text-[#718078] truncate">
                              Potensi Panen
                            </p>
                            <p className="mt-0.5 text-[11px] sm:text-xs font-semibold text-[#174C38] tabular-nums leading-tight">
                              {item.planted > 0
                                ? `${item.estimatedYieldKgMin}–${item.estimatedYieldKgMax} kg`
                                : 'Belum ada'}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-1 text-[11.5px] text-[#5E6D64]">
                          <span>
                            {item.readyNowCount > 0
                              ? `${item.readyNowCount} pohon siap panen sekarang`
                              : item.nearestHarvestDays !== null &&
                                  item.nearestHarvestDate
                                ? `Panen terdekat ~${item.nearestHarvestDays} hr (${formatShortIdDate(item.nearestHarvestDate)})`
                                : 'Belum ada jadwal panen'}
                          </span>
                          {item.dominantDisease && (
                            <span className="font-semibold text-[#B45309]">
                              Dominan:{' '}
                              {
                                DISEASE_GUIDES[
                                  item.dominantDisease
                                ].indonesianName.split(' (')[0]
                              }
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E6E8E3] pt-3">
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedFarmId(isFocused ? 'all' : item.farm.id)
                          }
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#174C38] hover:underline cursor-pointer"
                        >
                          <TrendingUp className="h-3.5 w-3.5" />
                          <span>
                            {isFocused
                              ? 'Sedang Difokuskan'
                              : 'Fokus Analitik'}
                          </span>
                        </button>

                        <Link
                          to={`/farms?farmId=${encodeURIComponent(item.farm.id)}`}
                          className="inline-flex items-center gap-1 rounded-full border border-[#DCE5DA] bg-white px-3 py-1 text-[11.5px] font-semibold text-[#174C38] hover:bg-[#174C38] hover:text-white hover:border-[#174C38] transition-colors"
                        >
                          <Sprout className="h-3 w-3" />
                          <span>Kebun 3D</span>
                          <ArrowUpRight className="h-3 w-3" />
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}

          {/* 5. Charts: Growth Stage Harvest Pipeline + Diagnosis Distribution + Daily Trend */}
          <div className="grid gap-4 lg:grid-cols-2">
            {portfolio.planted > 0 && (
              <Card className="p-5 sm:p-6">
                <CardHeader
                  title="Pipeline Fase Pertumbuhan"
                  description={`Distribusi ${portfolio.planted} pohon tertanam dari bibit hingga siap panen.`}
                />
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={stageChartData}
                      margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
                    >
                      <CartesianGrid
                        vertical={false}
                        strokeDasharray="3 4"
                        stroke="#E8EDE6"
                      />
                      <XAxis
                        dataKey="fase"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 11, fill: '#6B7A72' }}
                      />
                      <YAxis
                        allowDecimals={false}
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 11, fill: '#6B7A72' }}
                      />
                      <Tooltip
                        cursor={{ fill: 'rgba(23, 76, 56, 0.05)', radius: 10 }}
                        contentStyle={CHART_TOOLTIP_STYLE}
                      />
                      <Bar
                        dataKey="jumlah"
                        name="Jumlah Pohon"
                        maxBarSize={44}
                        radius={[10, 10, 4, 4]}
                      >
                        {stageChartData.map((_, index) => (
                          <Cell
                            key={index}
                            fill={STAGE_CHART_COLORS[index] ?? '#1D9A5C'}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>
            )}

            <Card
              className={`p-5 sm:p-6 ${portfolio.planted === 0 ? 'lg:col-span-2' : ''}`}
            >
              <CardHeader
                title="Distribusi Hasil Pemindaian"
                description="Berdasarkan catatan scan akun Anda, bukan prevalensi populasi umum."
              />
              {filteredRecords.length === 0 ? (
                <div className="flex h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-[#DCE5DA] bg-[#F8FAF7] px-5 text-center">
                  <MetricIllustration kind="leaf-scan" size="sm" />
                  <p className="mt-3 text-xs font-semibold text-[#18231D]">
                    Belum ada catatan pemindaian pada cakupan ini
                  </p>
                  <p className="mt-1 max-w-xs text-[11.5px] leading-relaxed text-[#718078]">
                    Simpan hasil AI Diagnosis untuk memantau sebaran kelas
                    kesehatan dan penyakit daun.
                  </p>
                  <Link to="/diagnosis" className="mt-3.5">
                    <Button
                      size="sm"
                      variant="outline"
                      className="rounded-full bg-white px-4 text-xs"
                    >
                      Mulai Scan Daun
                    </Button>
                  </Link>
                </div>
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={classStats}
                      margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
                    >
                      <CartesianGrid
                        vertical={false}
                        strokeDasharray="3 4"
                        stroke="#E8EDE6"
                      />
                      <XAxis
                        dataKey="name"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 10, fill: '#6B7A72' }}
                      />
                      <YAxis
                        allowDecimals={false}
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 11, fill: '#6B7A72' }}
                      />
                      <Tooltip
                        cursor={{ fill: 'rgba(23, 76, 56, 0.05)', radius: 10 }}
                        contentStyle={CHART_TOOLTIP_STYLE}
                      />
                      <Bar
                        dataKey="jumlah"
                        name="Jumlah Catatan"
                        fill="#1D9A5C"
                        maxBarSize={42}
                        radius={[10, 10, 4, 4]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>
          </div>

          {dailyTrend.length > 0 && (
            <Card className="p-5 sm:p-6">
              <CardHeader
                title="Tren Pemindaian Harian"
                description="Perbandingan catatan daun sehat vs dugaan gejala per hari."
                action={
                  <div className="flex items-center gap-3 text-[11.5px] font-medium text-[#5E6D64]">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-[#1D9A5C]" />
                      Sehat
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-[#D97706]" />
                      Gejala
                    </span>
                  </div>
                }
              />
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={dailyTrend}
                    margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
                  >
                    <CartesianGrid
                      vertical={false}
                      strokeDasharray="3 4"
                      stroke="#E8EDE6"
                    />
                    <XAxis
                      dataKey="tanggal"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 11, fill: '#6B7A72' }}
                    />
                    <YAxis
                      allowDecimals={false}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 11, fill: '#6B7A72' }}
                    />
                    <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                    <Area
                      type="monotone"
                      dataKey="sehat"
                      name="Sehat"
                      stroke="#1D9A5C"
                      strokeWidth={2}
                      fill="#1D9A5C"
                      fillOpacity={0.16}
                    />
                    <Area
                      type="monotone"
                      dataKey="gejala"
                      name="Dugaan Gejala"
                      stroke="#D97706"
                      strokeWidth={2}
                      fill="#D97706"
                      fillOpacity={0.14}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>
          )}

          {weatherLogs.length > 0 && (
            <Card className="p-5 sm:p-6">
              <CardHeader
                title="Ringkasan Log Cuaca Tersimpan"
                description="Snapshot pengamatan cuaca yang disimpan untuk korelasi kondisi lingkungan kebun."
              />
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {weatherLogs.slice(0, 4).map((w) => (
                  <div
                    key={w.id}
                    className="rounded-2xl border border-[#E5ECE3] bg-[#F7FAF6] p-3.5 text-xs"
                  >
                    <div className="flex items-center gap-1.5 font-semibold text-[#18231D] truncate">
                      <CloudSun className="h-3.5 w-3.5 text-[#D97706] shrink-0" />
                      <span className="truncate">
                        {w.farmName ?? w.locationName}
                      </span>
                    </div>
                    <p className="mt-1.5 font-display text-base font-semibold text-[#174C38] tabular-nums">
                      {w.temperatureC}°C · {w.relativeHumidity}% RH
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#718078]">
                      {w.conditionLabel} · {formatIndonesianDate(w.observedAt)}
                    </p>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}
    </AppShell>
  );
}
