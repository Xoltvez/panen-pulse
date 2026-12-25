import { lazy, Suspense, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  FileText,
  Leaf,
  Map as MapIcon,
  ScanLine,
  ShieldCheck,
  Sprout,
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
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { DISEASE_GUIDES } from '@/data/diseases';
import { cn } from '@/lib/utils';
import type { AdminDashboardBundle } from '@/services/adminService';
import {
  ADMIN_CHART_TOOLTIP_STYLE,
  DISEASE_SEMANTIC_META,
  getFarmRiskMeta,
} from './adminTokens';
import {
  ActivityTimeline,
  EmptyState,
  IntelligencePanel,
  type ActivityTimelineEntry,
} from './AdminUiPrimitives';

const RegionalFarmsMap3D = lazy(() =>
  import('./RegionalFarmsMap3D').then((m) => ({
    default: m.RegionalFarmsMap3D,
  }))
);

interface AdminOverviewSectionProps {
  bundle: AdminDashboardBundle;
  effectiveRegion: string;
  onPrintPdf: () => void;
}

export function AdminOverviewSection({
  bundle,
  effectiveRegion,
  onPrintPdf,
}: AdminOverviewSectionProps) {
  const navigate = useNavigate();
  const [trendRange, setTrendRange] = useState<'7d' | '14d' | 'all'>('14d');

  const healthyRatePct = useMemo(() => {
    if (bundle.overview.totalDiagnoses === 0) return null;
    return Math.round(
      (bundle.overview.healthyDiagnoses / bundle.overview.totalDiagnoses) * 100
    );
  }, [bundle]);

  const activeAlertsCount = useMemo(
    () => bundle.broadcasts.filter((b) => b.isActive).length,
    [bundle.broadcasts]
  );

  const riskCounts = useMemo(() => {
    const list = bundle.farms;
    return {
      kritis: list.filter((f) => f.riskLevel === 'kritis').length,
      waspada: list.filter((f) => f.riskLevel === 'waspada').length,
      sehat: list.filter((f) => f.riskLevel === 'sehat').length,
      belum: list.filter((f) => f.riskLevel === 'belum_dipindai').length,
    };
  }, [bundle.farms]);

  const regionStatusMeta = useMemo(() => {
    if (riskCounts.kritis > 0) {
      return { label: 'Prioritas Kritis', dot: '#D94B4B', text: '#B91C1C' };
    }
    if (riskCounts.waspada > 0) {
      return { label: 'Perlu Pantauan', dot: '#E6A23C', text: '#A16207' };
    }
    if (bundle.overview.totalDiagnoses > 0 && (healthyRatePct ?? 0) >= 80) {
      return { label: 'Sangat Baik', dot: '#229B69', text: '#174C38' };
    }
    return { label: 'Siap Pantau', dot: '#229B69', text: '#174C38' };
  }, [riskCounts, bundle.overview.totalDiagnoses, healthyRatePct]);

  const chartDistributionData = useMemo(
    () =>
      bundle.overview.diseaseDistribution.map((entry) => ({
        diseaseClass: entry.diseaseClass,
        name: DISEASE_SEMANTIC_META[entry.diseaseClass].shortLabel,
        jumlah: entry.count,
        fill: DISEASE_SEMANTIC_META[entry.diseaseClass].color,
      })),
    [bundle.overview.diseaseDistribution]
  );

  const visibleTrendData = useMemo(() => {
    const base = bundle.overview.dailyTrend;
    if (trendRange === '7d') return base.slice(-7);
    if (trendRange === '14d') return base.slice(-14);
    return base;
  }, [bundle.overview.dailyTrend, trendRange]);

  const priorityFarms = useMemo(() => {
    const order = { kritis: 0, waspada: 1, belum_dipindai: 2, sehat: 3 };
    return [...bundle.farms]
      .sort((a, b) => order[a.riskLevel] - order[b.riskLevel])
      .slice(0, 4);
  }, [bundle.farms]);

  const activityEntries = useMemo<ActivityTimelineEntry[]>(() => {
    const items: ActivityTimelineEntry[] = [];

    for (const review of bundle.reviews.slice(0, 5)) {
      const cls = review.verifiedClass ?? review.predictedClass;
      const isVerified = review.reviewStatus !== 'pending';
      items.push({
        id: `rev-${review.diagnosisId}`,
        kind: isVerified ? 'curation' : 'scan',
        title: isVerified
          ? `Kurasi ${DISEASE_GUIDES[cls].indonesianName.split(' (')[0]}`
          : `Scan Baru · ${DISEASE_GUIDES[cls].indonesianName.split(' (')[0]}`,
        detail: `${review.farmerName}${review.farmName ? ` · ${review.farmName}` : ''} (${Math.round(review.confidence * 100)}%)`,
        timestamp: review.reviewedAt ?? review.createdAt,
        dotColor: DISEASE_SEMANTIC_META[cls].color,
        to: '/admin/curation',
      });
    }

    for (const alert of bundle.broadcasts.slice(0, 3)) {
      items.push({
        id: `alert-${alert.id}`,
        kind: 'alert',
        title: `Peringatan Dini · ${alert.title}`,
        detail: `Target: ${alert.targetRegion} · ${alert.isActive ? 'Aktif' : 'Nonaktif'}`,
        timestamp: alert.createdAt,
        dotColor:
          alert.severity === 'danger'
            ? '#D94B4B'
            : alert.severity === 'warning'
              ? '#E6A23C'
              : '#2563EB',
        to: '/admin/alerts',
      });
    }

    return items
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
      .slice(0, 6);
  }, [bundle.reviews, bundle.broadcasts]);

  const [regionPrimary, regionSecondary] = useMemo(() => {
    const parts = effectiveRegion.split(',').map((s) => s.trim());
    return [parts[0] || effectiveRegion, parts.slice(1).join(', ') || 'Portal Dinas Pertanian & PPL'];
  }, [effectiveRegion]);

  return (
    <div className="space-y-5">
      {/* =====================================================================
       * 1. SWISS LUXURY GIS HERO BANNER + 4 FLOATING GLASS KPI CARDS (Design #2)
       * =================================================================== */}
      <section className="relative overflow-hidden rounded-[28px] border border-white/90 bg-gradient-to-br from-[#FBFDFB] via-[#F4F7F2] to-[#EBF2EC] px-5 pt-6 pb-5 sm:px-7 sm:pt-7 sm:pb-6 shadow-[0_18px_46px_-22px_rgba(16,44,32,0.18)]">
        {/* Seamless Sunlit Botanical Tomato Foliage Backdrop on Top-Right */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-0 top-0 h-full w-[62%] sm:w-[46%] overflow-hidden"
          style={{
            WebkitMaskImage:
              'linear-gradient(to left, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.58) 46%, transparent 94%)',
            maskImage:
              'linear-gradient(to left, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.58) 46%, transparent 94%)',
          }}
        >
          <img
            src="/images/dashboard-tomatoes.webp"
            alt=""
            className="h-full w-full object-cover object-center scale-105 opacity-85"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#F3F6F1]/85 via-transparent to-white/25" />
        </div>

        {/* Top Title + Editorial Tagline */}
        <div className="relative z-10 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-display text-2xl sm:text-[30px] font-bold tracking-tight text-[#102C20]">
              Regional Agricultural Overview
            </h1>
            <p className="mt-1 text-xs sm:text-sm font-medium text-[#55665D]">
              Data akurat, keputusan lebih tepat — pantauan wilayah{' '}
              <strong className="text-[#102C20]">{effectiveRegion}</strong>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link to="/admin/map">
              <Button
                type="button"
                size="sm"
                className="rounded-full px-4 shadow-[0_10px_24px_-8px_rgba(23,76,56,0.45)]"
                leftIcon={<MapIcon className="h-3.5 w-3.5" />}
              >
                Peta Satelit 3D
              </Button>
            </Link>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="rounded-full border-white/90 bg-white/90 px-3.5 backdrop-blur-md shadow-xs"
              leftIcon={<FileText className="h-3.5 w-3.5 text-[#174C38]" />}
              onClick={onPrintPdf}
            >
              PDF A4
            </Button>
          </div>
        </div>

        {/* 4 Floating Liquid-Glass Executive KPI Cards */}
        <div className="relative z-10 mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            {
              label: 'Total Kebun',
              value: bundle.overview.totalFarms,
              sub: `${bundle.overview.topLocations.length} titik wilayah`,
              icon: Leaf,
              iconBg: 'bg-[#E2F5EA] text-[#1D8A55]',
              to: '/admin/farms',
            },
            {
              label: 'AI Scan',
              value: bundle.overview.totalDiagnoses,
              sub: `${bundle.overview.pendingReviews} menunggu kurasi`,
              icon: ScanLine,
              iconBg: 'bg-[#E5F3F0] text-[#174C38]',
              to: '/admin/curation',
            },
            {
              label: 'Tanaman Sehat',
              value: healthyRatePct !== null ? `${healthyRatePct}%` : '0%',
              sub: `${bundle.overview.healthyDiagnoses} sampel sehat`,
              icon: ShieldCheck,
              iconBg: 'bg-[#DFF5EA] text-[#229B69]',
              to: '/admin/reports',
            },
            {
              label: 'Peringatan Dini',
              value: activeAlertsCount,
              sub: activeAlertsCount > 0 ? 'Aktif ke petani' : 'Wilayah kondusif',
              icon: AlertTriangle,
              iconBg: 'bg-[#FDECEC] text-[#D94B4B]',
              to: '/admin/alerts',
            },
          ].map((kpi) => {
            const Icon = kpi.icon;
            return (
              <Link
                key={kpi.label}
                to={kpi.to}
                className="group flex items-center gap-3.5 rounded-[20px] border border-white/95 bg-white/92 px-4 py-3.5 shadow-[0_14px_34px_-14px_rgba(16,44,32,0.18)] backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:bg-white hover:shadow-[0_18px_38px_-14px_rgba(16,44,32,0.24)]"
              >
                <span
                  className={cn(
                    'flex h-11 w-11 shrink-0 items-center justify-center rounded-full shadow-inner',
                    kpi.iconBg
                  )}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-display text-xl sm:text-[24px] font-bold leading-none tracking-tight tabular-nums text-[#102C20]">
                    {kpi.value}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-[#4B5C53] truncate">
                    {kpi.label}
                  </p>
                  <p className="text-[10.5px] text-[#7D8C84] truncate">
                    {kpi.sub}
                  </p>
                </div>
                <ArrowUpRight className="hidden sm:block h-4 w-4 shrink-0 text-[#9AA69F] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#174C38]" />
              </Link>
            );
          })}
        </div>
      </section>

      {/* =====================================================================
       * 2. CENTERPIECE: LIVE EMBEDDED 3D SATELLITE TERRAIN MAP (Design #2)
       * =================================================================== */}
      <Suspense
        fallback={
          <Skeleton className="h-[420px] w-full rounded-[26px]" />
        }
      >
        <RegionalFarmsMap3D
          variant="overview"
          farms={bundle.farms}
          regionScope={effectiveRegion}
          overview={bundle.overview}
          activeAlertsCount={activeAlertsCount}
          onOpenAlerts={() => navigate('/admin/alerts')}
          onOpenCuration={() => navigate('/admin/curation')}
        />
      </Suspense>

      {/* =====================================================================
       * 3. REGIONAL EXECUTIVE PROFILE BAR (exact Image 7 bottom showcase bar)
       * =================================================================== */}
      <div className="flex flex-col gap-4 rounded-[24px] border border-white/90 bg-white/96 p-4 sm:flex-row sm:items-center sm:justify-between shadow-[0_14px_34px_-18px_rgba(16,44,32,0.16)]">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="h-14 w-24 sm:h-16 sm:w-28 shrink-0 overflow-hidden rounded-2xl border border-[#DCE5DC] bg-[#EAF2EC]">
            <img
              src="/images/greenhouse-card.webp"
              alt={`Wilayah ${effectiveRegion}`}
              className="h-full w-full object-cover"
            />
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-base sm:text-lg font-bold tracking-tight text-[#102C20] truncate">
              {regionPrimary}
            </h2>
            <p className="text-xs text-[#66766D] truncate">{regionSecondary}</p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4 sm:flex sm:items-center sm:divide-x sm:divide-[#E5ECE6] sm:gap-0">
          <div className="sm:px-5">
            <p className="text-[11px] font-medium text-[#75857C]">Kebun Aktif</p>
            <p className="mt-0.5 font-display text-lg font-bold tabular-nums text-[#102C20]">
              {bundle.overview.totalFarms}
            </p>
          </div>
          <div className="sm:px-5">
            <p className="text-[11px] font-medium text-[#75857C]">
              Terkurasi PPL
            </p>
            <p className="mt-0.5 font-display text-lg font-bold tabular-nums text-[#102C20]">
              {bundle.overview.approvedReviews +
                bundle.overview.correctedReviews}
            </p>
          </div>
          <div className="sm:pl-5 sm:pr-2">
            <p className="text-[11px] font-medium text-[#75857C]">Status</p>
            <p
              className="mt-1 inline-flex items-center gap-1.5 text-sm font-bold"
              style={{ color: regionStatusMeta.text }}
            >
              <span
                className="h-2.5 w-2.5 rounded-full shrink-0"
                style={{ backgroundColor: regionStatusMeta.dot }}
              />
              <span>{regionStatusMeta.label}</span>
            </p>
          </div>
        </div>
      </div>

      {/* =====================================================================
       * 4. ANALYTICS ROW: 6-Class Disease Distribution + Daily Scan Trends
       * =================================================================== */}
      <div className="grid gap-4 lg:grid-cols-2">
        <IntelligencePanel
          title="Distribusi 6 Kelas Daun Wilayah"
          description="Menggunakan label terverifikasi kurator bila sampel telah dikoreksi."
          icon={BarChart3}
          iconTone="forest"
          action={<Badge tone="neutral">6 Kelas</Badge>}
        >
          {bundle.overview.totalDiagnoses === 0 ? (
            <div className="space-y-4">
              <EmptyState
                icon={BarChart3}
                title={`Menunggu Pemindaian Wilayah ${effectiveRegion}`}
                description="Grafik distribusi otomatis terisi secara real-time saat petani menyimpan hasil skrining AI Diagnosis."
                compact
              />
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {chartDistributionData.map((item) => (
                  <span
                    key={item.diseaseClass}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#E2EAE4] bg-[#F8FAF8] px-2.5 py-0.5 text-[10.5px] font-medium text-[#4E5E55]"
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
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartDistributionData}
                  margin={{ top: 8, right: 8, left: -18, bottom: 10 }}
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
                    tick={{ fontSize: 10, fill: '#66766D' }}
                    interval={0}
                    angle={-14}
                    textAnchor="end"
                    height={42}
                  />
                  <YAxis
                    allowDecimals={false}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 10.5, fill: '#66766D' }}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(23, 76, 56, 0.05)', radius: 8 }}
                    contentStyle={ADMIN_CHART_TOOLTIP_STYLE}
                  />
                  <Bar
                    dataKey="jumlah"
                    name="Jumlah Scan"
                    maxBarSize={42}
                    radius={[10, 10, 4, 4]}
                  >
                    {chartDistributionData.map((entry) => (
                      <Cell key={entry.diseaseClass} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </IntelligencePanel>

        <IntelligencePanel
          title="Tren Pemindaian Harian"
          description="Perbandingan sampel daun sehat terhadap temuan dugaan gejala."
          icon={Activity}
          iconTone="sky"
          action={
            <div className="inline-flex rounded-full border border-[#DCE5DA] bg-[#F6F8F5] p-0.5 text-[11px] font-semibold">
              {(
                [
                  { id: '7d', label: '7H' },
                  { id: '14d', label: '14H' },
                  { id: 'all', label: 'Semua' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTrendRange(opt.id)}
                  className={cn(
                    'rounded-full px-2.5 py-1 transition-colors cursor-pointer',
                    trendRange === opt.id
                      ? 'bg-[#174C38] text-white'
                      : 'text-[#66766D] hover:text-[#18231E]'
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          }
        >
          {visibleTrendData.length === 0 ? (
            <EmptyState
              icon={Activity}
              title="Belum Ada Tren Harian Tercatat"
              description="Kurva harian akan otomatis terbentuk begitu ada riwayat pemindaian daun di wilayah kerja Anda."
              compact
            />
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={visibleTrendData}
                  margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
                >
                  <CartesianGrid
                    vertical={false}
                    strokeDasharray="3 4"
                    stroke="#E8EDE6"
                  />
                  <XAxis
                    dataKey="date"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 10.5, fill: '#66766D' }}
                  />
                  <YAxis
                    allowDecimals={false}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 10.5, fill: '#66766D' }}
                  />
                  <Tooltip contentStyle={ADMIN_CHART_TOOLTIP_STYLE} />
                  <Area
                    type="monotone"
                    dataKey="healthy"
                    name="Sehat"
                    stroke="#229B69"
                    strokeWidth={2}
                    fill="#229B69"
                    fillOpacity={0.16}
                  />
                  <Area
                    type="monotone"
                    dataKey="diseased"
                    name="Bergejala"
                    stroke="#E6A23C"
                    strokeWidth={2}
                    fill="#E6A23C"
                    fillOpacity={0.16}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </IntelligencePanel>
      </div>

      {/* =====================================================================
       * 5. PRIORITY INSPECTION RADAR + RECENT ACTIVITY TIMELINE
       * =================================================================== */}
      <div className="grid gap-4 lg:grid-cols-12">
        <IntelligencePanel
          title="Prioritas Inspeksi Kebun"
          description="Kebun diurutkan berdasarkan tingkat risiko tertinggi untuk jadwal kunjungan PPL."
          icon={Sprout}
          iconTone="emerald"
          className="lg:col-span-6"
          action={
            <Link
              to="/admin/farms"
              className="text-xs font-semibold text-[#174C38] hover:underline"
            >
              Semua Kebun
            </Link>
          }
        >
          {priorityFarms.length === 0 ? (
            <EmptyState
              icon={Sprout}
              title="Belum Ada Kebun"
              description={`Kebun yang terdaftar di ${effectiveRegion} akan tampil otomatis di sini.`}
              compact
            />
          ) : (
            <div className="space-y-2.5">
              {priorityFarms.map((farm) => {
                const risk = getFarmRiskMeta(farm.riskLevel);
                return (
                  <Link
                    key={farm.id}
                    to="/admin/farms"
                    className="flex items-center justify-between gap-3 rounded-2xl border border-[#E5ECE6] bg-[#F8FAF8] px-4 py-3 transition-all hover:border-[#174C38]/35 hover:bg-white hover:shadow-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs sm:text-[13px] font-bold text-[#18231E]">
                        {farm.name}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-[#66766D]">
                        {farm.location} · Pemilik: {farm.ownerName} ·{' '}
                        {farm.totalScans} scan
                      </p>
                    </div>
                    <Badge tone={risk.tone} className="shrink-0">
                      {risk.shortLabel}
                    </Badge>
                  </Link>
                );
              })}
            </div>
          )}
        </IntelligencePanel>

        <IntelligencePanel
          title="Aktivitas Operasional Terbaru"
          description="Jejak pemindaian daun, verifikasi kurator PPL, dan peringatan dini wilayah."
          icon={Activity}
          iconTone="forest"
          className="lg:col-span-6"
        >
          <ActivityTimeline
            entries={activityEntries}
            emptyIcon={Activity}
            emptyTitle="Belum Ada Aktivitas Terbaru"
            emptyDescription="Riwayat pemindaian, verifikasi kurator, dan peringatan dini akan tercatat otomatis di sini."
          />
        </IntelligencePanel>
      </div>
    </div>
  );
}
