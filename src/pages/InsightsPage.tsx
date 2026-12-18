import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  CheckCircle2,
  CloudSun,
  Download,
  RefreshCw,
  Sparkles,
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
        : classStats.map((s) => [s.name, '-', 0, 0, '-', 0, 0, 0, 0, '-', s.name, s.jumlah])
    );
  };

  return (
    <AppShell
      title="Analitik & Ringkasan AI Kebun"
      subtitle="Analisis kesehatan semua kebun & per kebun, proyeksi jumlah panen, serta ringkasan cerdas dari data nyata Anda."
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
                triggerClassName="h-10 rounded-full border border-[#E6E8E3] bg-white px-3.5 text-xs font-medium text-[#18231D]"
              />
            )}
            {hasAnyAnalyticsData && (
              <Button
                variant="outline"
                size="sm"
                className="h-10 rounded-full bg-white px-4"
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
          Statistik kesehatan kebun, estimasi panen, dan ringkasan AI hanya
          dihitung dari rekaman nyata akun Anda.{' '}
          <Link to="/login" className="font-semibold underline">
            Masuk di sini
          </Link>{' '}
          untuk membuka analitik kebun.
        </Alert>
      ) : isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-52 rounded-[22px]" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Skeleton className="h-64" />
            <Skeleton className="h-64" />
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
              pertama untuk melihat ringkasan AI, kesehatan per kebun, dan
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
                  Mulai Scan Daun AI
                </Button>
              </Link>
            </div>
          </div>
        </Card>
      ) : (
        <div className="space-y-5">
          {/* 1. AI Agronomy Summary Card */}
          <Card padded={false} className="overflow-hidden border-[#CBE0D2]">
            <div className="bg-gradient-to-r from-[#143D2D] via-[#174C38] to-[#1E6B4B] px-5 py-4 text-white">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 text-[#B8E986] backdrop-blur-sm">
                    <Sparkles className="h-4.5 w-4.5" />
                  </span>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display text-sm sm:text-base font-semibold">
                        Ringkasan &amp; Analisis AI Agronomi
                      </h2>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                          aiReport.overallStatus === 'kritis'
                            ? 'bg-[#DC2626] text-white'
                            : aiReport.overallStatus === 'waspada'
                              ? 'bg-[#F59E0B] text-[#18231D]'
                              : 'bg-[#B8E986] text-[#143D2D]'
                        }`}
                      >
                        {aiReport.statusLabel}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-white/75">
                      Cakupan: {portfolio.scopeLabel} · Diperbarui{' '}
                      {formatIndonesianDate(aiReport.generatedAt)}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleRefreshAi}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/12 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-white/20 transition-colors cursor-pointer"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${isRefreshingAi ? 'animate-spin' : ''}`}
                  />
                  <span>Perbarui Analisis</span>
                </button>
              </div>
            </div>

            <div className="grid gap-5 p-5 lg:grid-cols-12">
              <div className="lg:col-span-7 space-y-3.5">
                <div>
                  <p className="text-sm sm:text-[15px] font-semibold leading-snug text-[#18231D]">
                    {aiReport.headline}
                  </p>
                  <p className="mt-1.5 text-xs sm:text-[13px] leading-relaxed text-[#526058]">
                    {aiReport.executiveSummary}
                  </p>
                </div>

                {aiReport.keyFindings.length > 0 && (
                  <div className="rounded-2xl border border-[#E3EAE1] bg-[#F8FAF7] p-3.5 space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[#174C38]">
                      Temuan Utama dari Data Kebun
                    </p>
                    <ul className="space-y-1.5 text-xs text-[#45504A]">
                      {aiReport.keyFindings.map((finding) => (
                        <li key={finding} className="flex items-start gap-2">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1D9A5C]" />
                          <span>{finding}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <div className="lg:col-span-5 flex flex-col justify-between gap-2.5">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#174C38]">
                  Rekomendasi Aksi Prioritas
                </p>
                <div className="flex-1 space-y-2.5">
                  {aiReport.actionRecommendations.map((rec) => (
                    <div
                      key={rec.title}
                      className="rounded-2xl border border-[#DCE5DA] bg-white p-3.5 space-y-1.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-semibold text-[#18231D]">
                          {rec.title}
                        </p>
                        {rec.linkTo && rec.linkLabel && (
                          <Link
                            to={rec.linkTo}
                            className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-semibold text-[#174C38] hover:underline"
                          >
                            {rec.linkLabel}
                            <ArrowUpRight className="h-3 w-3" />
                          </Link>
                        )}
                      </div>
                      <p className="text-[11.5px] leading-relaxed text-[#5E6D64]">
                        {rec.detail}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </Card>

          {/* 2. 4 Key Metrics: Health, Harvest Count, Yield Forecast, AI Scans */}
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <Card tone="green" className="p-4.5">
              <p className="text-xs text-white/85">Kesehatan Tanaman</p>
              <p className="mt-1.5 font-display text-3xl font-semibold tabular-nums">
                {portfolio.healthPct}%
              </p>
              <p className="mt-1 text-[11px] text-white/80">
                {portfolio.planted > 0
                  ? `${portfolio.healthyPlants} sehat · ${portfolio.diseasedPlants} bergejala (${portfolio.planted}/${portfolio.totalSlots} petak)`
                  : `${portfolio.scanHealthy} sehat dari ${portfolio.scanTotal} scan`}
              </p>
            </Card>

            <Card className="p-4.5">
              <p className="text-xs text-[#718078]">
                Proyeksi Pohon Akan Dipanen
              </p>
              <p className="mt-1.5 font-display text-3xl font-semibold text-[#18231D] tabular-nums">
                {portfolio.planted}
                <span className="ml-1 text-xs font-normal text-[#718078]">
                  pohon aktif
                </span>
              </p>
              <p className="mt-1 text-[11px] text-[#174C38] font-medium">
                {portfolio.readyNowCount > 0
                  ? `${portfolio.readyNowCount} siap petik · ${portfolio.harvestWithin30Days} panen ≤ 30 hr`
                  : portfolio.nearestHarvestDays !== null &&
                      portfolio.nearestHarvestDate
                    ? `Terdekat ~${portfolio.nearestHarvestDays} hr (${formatShortIdDate(portfolio.nearestHarvestDate)})`
                    : 'Belum ada pohon tertanam'}
              </p>
            </Card>

            <Card className="p-4.5">
              <p className="text-xs text-[#718078]">Estimasi Potensi Panen</p>
              <p className="mt-1.5 font-display text-3xl font-semibold text-[#18231D] tabular-nums">
                {portfolio.planted > 0
                  ? `${portfolio.estimatedYieldKgMin}–${portfolio.estimatedYieldKgMax}`
                  : '0'}
                <span className="ml-1 text-xs font-normal text-[#718078]">
                  kg
                </span>
              </p>
              <p className="mt-1 text-[11px] text-[#718078]">
                Indikatif 1,5–2,5 kg/pohon sehat (menyesuaikan gejala)
              </p>
            </Card>

            <Card className="p-4.5">
              <p className="text-xs text-[#718078]">Riwayat Pemindaian AI</p>
              <p className="mt-1.5 font-display text-3xl font-semibold text-[#18231D] tabular-nums">
                {portfolio.scanTotal}
              </p>
              <p className="mt-1 text-[11px] text-[#718078]">
                {portfolio.scanHealthy} sehat · {portfolio.scanDiseased} dugaan
                gejala
              </p>
            </Card>
          </div>

          {/* 3. Per-Farm Health & Harvest Breakdown */}
          {perFarmAnalytics.length > 0 && (
            <Card className="p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-semibold text-[#18231D]">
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
                    className="rounded-full border border-[#DCE3D9] bg-[#F7F9F6] px-3 py-1 text-xs font-semibold text-[#174C38] hover:bg-[#174C38] hover:text-white transition-colors cursor-pointer"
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
                      className={`flex flex-col justify-between rounded-2xl border p-4 transition-all ${
                        isFocused
                          ? 'border-[#174C38] bg-[#F4FBF6] shadow-xs'
                          : 'border-[#E3EAE1] bg-[#FAFBF9]'
                      }`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h4 className="text-sm font-semibold text-[#18231D] truncate">
                              {item.farm.name}
                            </h4>
                            <p className="text-[11px] text-[#718078] truncate">
                              {item.farm.location}
                            </p>
                          </div>
                          <Badge tone={badgeTone}>{statusText}</Badge>
                        </div>

                        {/* Health Progress Bar */}
                        <div>
                          <div className="mb-1 flex items-center justify-between text-[11px]">
                            <span className="font-medium text-[#5E6D64]">
                              Tingkat Kesehatan Kebun
                            </span>
                            <span className="font-semibold text-[#18231D] tabular-nums">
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
                                    : 'bg-[#1D9A5C]'
                              }`}
                              style={{
                                width: `${item.planted > 0 || item.scanCount > 0 ? item.healthPct : 0}%`,
                              }}
                            />
                          </div>
                        </div>

                        {/* Per-Farm Mini Stats */}
                        <div className="grid grid-cols-3 gap-2 text-center">
                          <div className="rounded-xl border border-[#E6E8E3] bg-white px-2 py-2">
                            <p className="text-[10px] text-[#718078]">
                              Tertanam
                            </p>
                            <p className="mt-0.5 text-xs font-semibold text-[#18231D] tabular-nums">
                              {item.planted}/{item.totalSlots}
                            </p>
                          </div>
                          <div className="rounded-xl border border-[#E6E8E3] bg-white px-2 py-2">
                            <p className="text-[10px] text-[#718078]">
                              Bergejala
                            </p>
                            <p
                              className={`mt-0.5 text-xs font-semibold tabular-nums ${
                                item.diseasedPlants > 0
                                  ? 'text-[#B91C1C]'
                                  : 'text-[#1D9A5C]'
                              }`}
                            >
                              {item.diseasedPlants} pohon
                            </p>
                          </div>
                          <div className="rounded-xl border border-[#E6E8E3] bg-white px-2 py-2">
                            <p className="text-[10px] text-[#718078]">
                              Potensi Panen
                            </p>
                            <p className="mt-0.5 text-xs font-semibold text-[#174C38] tabular-nums">
                              {item.planted > 0
                                ? `${item.estimatedYieldKgMin}–${item.estimatedYieldKgMax} kg`
                                : 'Belum ada'}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-[#5E6D64]">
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

                      <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-[#E6E8E3] pt-3">
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedFarmId(isFocused ? 'all' : item.farm.id)
                          }
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#174C38] hover:underline cursor-pointer"
                        >
                          <TrendingUp className="h-3.5 w-3.5" />
                          <span>
                            {isFocused
                              ? 'Sedang Difokuskan'
                              : 'Fokus Analitik Kebun'}
                          </span>
                        </button>

                        <Link
                          to={`/farms?farmId=${encodeURIComponent(item.farm.id)}`}
                          className="inline-flex items-center gap-1 rounded-full border border-[#DCE5DA] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#174C38] hover:bg-[#174C38] hover:text-white transition-colors"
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

          {/* 4. Charts: Growth Stage Harvest Pipeline + Diagnosis Distribution + Daily Trend */}
          <div className="grid gap-4 lg:grid-cols-2">
            {portfolio.planted > 0 && (
              <Card>
                <CardHeader
                  title="Pipeline Fase Pertumbuhan & Panen"
                  description={`Distribusi ${portfolio.planted} pohon tertanam berdasarkan fase tumbuh (Bibit hingga Siap Panen).`}
                />
                <div className="h-68 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={stageChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E6E8E3" />
                      <XAxis
                        dataKey="fase"
                        tick={{ fontSize: 11, fill: '#718078' }}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fontSize: 11, fill: '#718078' }}
                      />
                      <Tooltip />
                      <Bar
                        dataKey="jumlah"
                        name="Jumlah Pohon"
                        radius={[10, 10, 0, 0]}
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

            <Card className={portfolio.planted === 0 ? 'lg:col-span-2' : ''}>
              <CardHeader
                title="Distribusi Kelas Hasil Pemindaian"
                description="Berdasarkan jumlah catatan scan akun Anda (bukan prevalensi populasi umum)."
              />
              {filteredRecords.length === 0 ? (
                <div className="flex h-68 flex-col items-center justify-center text-center">
                  <p className="text-xs font-semibold text-[#18231D]">
                    Belum ada catatan pemindaian AI pada cakupan ini
                  </p>
                  <p className="mt-1 text-xs text-[#718078]">
                    Simpan hasil AI Diagnosis untuk memantau grafik distribusi
                    kelas penyakit.
                  </p>
                </div>
              ) : (
                <div className="h-68 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={classStats}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E6E8E3" />
                      <XAxis
                        dataKey="name"
                        tick={{ fontSize: 10, fill: '#718078' }}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fontSize: 11, fill: '#718078' }}
                      />
                      <Tooltip />
                      <Bar
                        dataKey="jumlah"
                        name="Jumlah Catatan"
                        fill="#1D9A5C"
                        radius={[10, 10, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>
          </div>

          {dailyTrend.length > 0 && (
            <Card>
              <CardHeader
                title="Tren Pemindaian Harian"
                description="Perbandingan catatan daun sehat vs dugaan gejala per hari."
              />
              <div className="h-68 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={dailyTrend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E6E8E3" />
                    <XAxis
                      dataKey="tanggal"
                      tick={{ fontSize: 11, fill: '#718078' }}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: '#718078' }}
                    />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="sehat"
                      name="Sehat"
                      stroke="#1D9A5C"
                      fill="#1D9A5C"
                      fillOpacity={0.18}
                    />
                    <Area
                      type="monotone"
                      dataKey="gejala"
                      name="Dugaan Gejala"
                      stroke="#D97706"
                      fill="#D97706"
                      fillOpacity={0.14}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>
          )}

          {weatherLogs.length > 0 && (
            <Card>
              <CardHeader
                title="Ringkasan Log Cuaca Tersimpan"
                description="Snapshot pengamatan cuaca yang disimpan untuk korelasi kondisi lingkungan kebun."
              />
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {weatherLogs.slice(0, 4).map((w) => (
                  <div
                    key={w.id}
                    className="rounded-2xl bg-[#F6F7F4] p-3.5 text-xs"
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
