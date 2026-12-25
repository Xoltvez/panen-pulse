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
  Video,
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
       * 1. SWISS LUXURY EDITORIAL HEADER + 4 SCULPTED 3D-ELEVATED KPI CARDS
       *    (Open airy canvas — zero recycled flat card banner!)
       * =================================================================== */}
      <section className="relative space-y-5 pt-1">
        {/* Clean Editorial Header directly on the Swiss Luxury canvas */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#1D8A55]">
              Agricultural Intelligence · {effectiveRegion}
            </p>
            <h1 className="mt-1 font-display text-2xl sm:text-[32px] font-bold tracking-tight text-[#102C20]">
              Regional Agricultural Overview
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-[#5B6C63]">
              Data akurat, keputusan lebih tepat — pantauan geospasial dan kesehatan tanaman secara real-time.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link to="/admin/map">
              <Button
                type="button"
                size="sm"
                className="rounded-full px-4 shadow-[0_12px_28px_-10px_rgba(23,76,56,0.5)]"
                leftIcon={<MapIcon className="h-3.5 w-3.5" />}
              >
                Peta Satelit 3D
              </Button>
            </Link>
            <Link to="/admin/cctv">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="rounded-full border-[#C4E4D1] bg-[#EDF8F2] px-4 text-[#174C38] shadow-[0_6px_18px_-8px_rgba(16,44,32,0.14)] hover:bg-[#DFF3E8]"
                leftIcon={<Video className="h-3.5 w-3.5 text-[#1D9A5C]" />}
              >
                CCTV Satgas AI
              </Button>
            </Link>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="rounded-full border-[#D6E0D8] bg-white px-4 shadow-[0_6px_18px_-8px_rgba(16,44,32,0.14)] hover:bg-[#F7FAF7]"
              leftIcon={<FileText className="h-3.5 w-3.5 text-[#174C38]" />}
              onClick={onPrintPdf}
            >
              PDF A4
            </Button>
          </div>
        </div>

        {/* 4 Sculpted 3D-Elevated KPI Cards with Gradient Orb Medallions */}
        <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
          {[
            {
              label: 'Total Kebun',
              value: bundle.overview.totalFarms,
              sub: `${bundle.overview.topLocations.length} titik wilayah`,
              icon: Leaf,
              orbStyle:
                'bg-gradient-to-br from-[#34D399] via-[#1D9A5C] to-[#125B3E] text-white shadow-[0_10px_22px_-6px_rgba(29,154,92,0.55)]',
              to: '/admin/farms',
            },
            {
              label: 'AI Scan',
              value: bundle.overview.totalDiagnoses,
              sub: `${bundle.overview.pendingReviews} menunggu kurasi`,
              icon: ScanLine,
              orbStyle:
                'bg-gradient-to-br from-[#38BDF8] via-[#0E7490] to-[#134E4A] text-white shadow-[0_10px_22px_-6px_rgba(14,116,144,0.48)]',
              to: '/admin/curation',
            },
            {
              label: 'Tanaman Sehat',
              value: healthyRatePct !== null ? `${healthyRatePct}%` : '0%',
              sub: `${bundle.overview.healthyDiagnoses} sampel sehat`,
              icon: ShieldCheck,
              orbStyle:
                'bg-gradient-to-br from-[#4ADE80] via-[#16A34A] to-[#14532D] text-white shadow-[0_10px_22px_-6px_rgba(22,163,74,0.52)]',
              to: '/admin/reports',
            },
            {
              label: 'Peringatan Dini',
              value: activeAlertsCount,
              sub: activeAlertsCount > 0 ? 'Aktif ke petani' : 'Wilayah kondusif',
              icon: AlertTriangle,
              orbStyle:
                'bg-gradient-to-br from-[#FB7185] via-[#E11D48] to-[#9F1239] text-white shadow-[0_10px_22px_-6px_rgba(225,29,72,0.48)]',
              to: '/admin/alerts',
            },
          ].map((kpi) => {
            const Icon = kpi.icon;
            return (
              <Link
                key={kpi.label}
                to={kpi.to}
                className="group relative flex flex-col items-start gap-2.5 sm:flex-row sm:items-center sm:gap-3.5 rounded-[22px] border border-white bg-gradient-to-b from-white to-[#F9FBF9] p-4 shadow-[0_18px_40px_-18px_rgba(16,44,32,0.16),0_2px_6px_rgba(16,44,32,0.04)] ring-1 ring-[#E4ECE6] transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_24px_48px_-16px_rgba(16,44,32,0.24)]"
              >
                <span
                  className={cn(
                    'flex h-11 w-11 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-2xl',
                    kpi.orbStyle
                  )}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <div className="w-full min-w-0 flex-1">
                  <p className="font-display text-2xl sm:text-[26px] font-bold leading-none tracking-tight tabular-nums text-[#102C20]">
                    {kpi.value}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-[#3C4E44]">
                    {kpi.label}
                  </p>
                  <p className="text-[10.5px] text-[#7A8A81] truncate">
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
