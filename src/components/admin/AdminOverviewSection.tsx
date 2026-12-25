import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Map as MapIcon,
  MapPin,
  Megaphone,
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
import { Card } from '@/components/ui/Card';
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
  ExecutiveKpiCard,
  HealthIndexGauge,
  IntelligencePanel,
  type ActivityTimelineEntry,
} from './AdminUiPrimitives';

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

  const highRiskFarmsCount = riskCounts.kritis + riskCounts.waspada;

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

  return (
    <div className="space-y-5">
      {/* 1. Botanical Intelligence Executive Hero — Unified Light Surface + Forest Health Card */}
      <div className="grid gap-4 lg:grid-cols-12">
        <Card
          padded={false}
          className="relative overflow-hidden lg:col-span-8 p-5 sm:p-6 flex flex-col justify-between gap-5"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-20 -right-16 h-60 w-60 rounded-full bg-[#229B69]/[0.08] blur-3xl"
          />

          <div className="relative space-y-3">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#D3E6DA] bg-[#EFF7F2] px-3 py-1 text-[11px] font-semibold text-[#174C38]">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#229B69]" />
              <span>Wilayah Kerja · {effectiveRegion}</span>
            </div>

            <div>
              <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-[#102C20]">
                Agricultural Intelligence Center
              </h1>
              <p className="mt-1.5 max-w-2xl text-xs sm:text-[13.5px] leading-relaxed text-[#5E6D64]">
                Pusat pemantauan kesehatan tanaman, kondisi perkebunan, dan
                sistem peringatan dini berbasis kecerdasan buatan untuk wilayah{' '}
                <strong className="text-[#18231E]">{effectiveRegion}</strong>.
              </p>
            </div>
          </div>

          <div className="relative flex flex-wrap items-center gap-2.5">
            <Link to="/admin/map">
              <Button
                type="button"
                size="sm"
                className="rounded-full px-4"
                leftIcon={<MapIcon className="h-3.5 w-3.5" />}
              >
                Buka Peta 3D Wilayah
              </Button>
            </Link>
            <Link to="/admin/alerts">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="rounded-full bg-white px-4"
                leftIcon={<Megaphone className="h-3.5 w-3.5 text-[#174C38]" />}
              >
                Terbitkan Peringatan Dini
              </Button>
            </Link>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="rounded-full bg-white px-4"
              leftIcon={<FileText className="h-3.5 w-3.5 text-[#174C38]" />}
              onClick={onPrintPdf}
            >
              Laporan PDF A4
            </Button>
          </div>
        </Card>

        {/* Deep Forest Regional Health Index Card */}
        <Card
          tone="green"
          padded={false}
          className="relative overflow-hidden lg:col-span-4 p-5 sm:p-6 bg-gradient-to-br from-[#102C20] via-[#174C38] to-[#1D6B48] flex flex-col justify-between gap-4"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-12 -right-12 h-40 w-40 rounded-full bg-[#B8E986]/15 blur-2xl"
          />

          <div className="relative">
            <HealthIndexGauge
              percentage={healthyRatePct}
              healthyCount={bundle.overview.healthyDiagnoses}
              totalCount={bundle.overview.totalDiagnoses}
              label="Indeks Kesehatan Wilayah"
            />
          </div>

          <div className="relative grid grid-cols-3 gap-2 border-t border-white/15 pt-3.5 text-center">
            <div className="rounded-xl border border-white/12 bg-white/[0.08] py-2">
              <p className="font-display text-base font-bold tabular-nums text-white">
                {bundle.overview.totalFarms}
              </p>
              <p className="text-[10px] text-white/75">Kebun</p>
            </div>
            <div className="rounded-xl border border-white/12 bg-white/[0.08] py-2">
              <p className="font-display text-base font-bold tabular-nums text-[#FDE68A]">
                {highRiskFarmsCount}
              </p>
              <p className="text-[10px] text-white/75">Perlu Cek</p>
            </div>
            <div className="rounded-xl border border-white/12 bg-white/[0.08] py-2">
              <p className="font-display text-base font-bold tabular-nums text-[#B8E986]">
                {bundle.overview.approvedReviews +
                  bundle.overview.correctedReviews}
              </p>
              <p className="text-[10px] text-white/75">Terkurasi</p>
            </div>
          </div>
        </Card>
      </div>

      {/* 2. 6 Executive KPI Cards — spacious 3x2 grid on desktop (zero truncation) */}
      <div className="grid gap-3.5 grid-cols-2 md:grid-cols-3">
        <ExecutiveKpiCard
          label="Kebun Terdaftar"
          value={bundle.overview.totalFarms}
          description={`${bundle.overview.topLocations.length} titik lokasi`}
          icon={Sprout}
          accentTone="forest"
          statusDot="#174C38"
          to="/admin/farms"
        />
        <ExecutiveKpiCard
          label="Total Scan AI"
          value={bundle.overview.totalDiagnoses}
          description="Rekaman nyata petani"
          icon={Activity}
          accentTone="sky"
          statusDot="#1D5B96"
          to="/admin/reports"
        />
        <ExecutiveKpiCard
          label="Daun Sehat"
          value={bundle.overview.healthyDiagnoses}
          description={
            healthyRatePct !== null
              ? `${healthyRatePct}% rasio sehat`
              : 'Belum ada scan'
          }
          icon={CheckCircle2}
          accentTone="emerald"
          statusDot="#229B69"
          to="/admin/curation"
        />
        <ExecutiveKpiCard
          label="Temuan Gejala"
          value={bundle.overview.diseasedDiagnoses}
          description="Terindikasi penyakit"
          icon={AlertTriangle}
          accentTone="amber"
          statusDot="#E6A23C"
          to="/admin/curation"
        />
        <ExecutiveKpiCard
          label="Antrean Kurasi"
          value={bundle.overview.pendingReviews}
          description={`${bundle.overview.uncertainDiagnoses} keyakinan <60%`}
          icon={ClipboardCheck}
          accentTone="amber"
          statusDot="#E87536"
          to="/admin/curation"
        />
        <ExecutiveKpiCard
          label="Peringatan Aktif"
          value={activeAlertsCount}
          description="Tayang ke petani"
          icon={Megaphone}
          accentTone="red"
          statusDot="#D94B4B"
          to="/admin/alerts"
        />
      </div>

      {/* 3. Main Analytics Row: 6-Class Disease Distribution + Scanning Trends */}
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

      {/* 4. Geospatial Map Preview + Priority Inspection Radar */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Regional Intelligence Map Preview */}
        <IntelligencePanel
          title="Pratinjau Peta Spasial 3D"
          description={`Sebaran ${bundle.farms.length} kebun dalam batas wilayah ${effectiveRegion}.`}
          icon={MapIcon}
          iconTone="forest"
          className="lg:col-span-6 flex flex-col justify-between"
          action={
            <Link
              to="/admin/map"
              className="inline-flex items-center gap-1 rounded-full bg-[#EAF4EE] px-3 py-1 text-[11px] font-semibold text-[#174C38] hover:bg-[#174C38] hover:text-white transition-colors"
            >
              <span>Peta Penuh</span>
              <ArrowUpRight className="h-3 w-3" />
            </Link>
          }
        >
          <div className="space-y-4">
            {/* Architectural Mini Spatial Grid Preview */}
            <Link
              to="/admin/map"
              className="group relative block overflow-hidden rounded-2xl border border-[#D4E2D8] bg-gradient-to-br from-[#EAF5EE] via-[#F2F8F3] to-[#E2EFE6] p-4 transition-all hover:border-[#174C38]/45"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-45"
                style={{
                  backgroundImage:
                    'linear-gradient(to right, rgba(23,76,56,0.09) 1px, transparent 1px), linear-gradient(to bottom, rgba(23,76,56,0.09) 1px, transparent 1px)',
                  backgroundSize: '26px 26px',
                }}
              />
              <div className="relative flex items-center justify-between gap-3">
                <div className="space-y-1">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#174C38] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#B8E986]">
                    <MapPin className="h-3 w-3" />
                    {effectiveRegion}
                  </span>
                  <p className="font-display text-sm font-bold text-[#102C20]">
                    Eksplorasi Peta 3D &amp; Citra Satelit
                  </p>
                  <p className="text-[11.5px] text-[#52645A]">
                    Inspeksi marker risiko, batas wilayah, dan fokus kamera 3D
                    per kebun.
                  </p>
                </div>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white text-[#174C38] shadow-sm transition-transform group-hover:scale-105">
                  <ArrowUpRight className="h-4.5 w-4.5" />
                </span>
              </div>

              <div className="relative mt-4 grid grid-cols-4 gap-2 text-center">
                {[
                  { label: 'Sehat', val: riskCounts.sehat, color: '#229B69' },
                  { label: 'Waspada', val: riskCounts.waspada, color: '#E6A23C' },
                  { label: 'Kritis', val: riskCounts.kritis, color: '#D94B4B' },
                  { label: 'Belum', val: riskCounts.belum, color: '#66766D' },
                ].map((s) => (
                  <div
                    key={s.label}
                    className="rounded-xl border border-white/80 bg-white/90 py-2 shadow-2xs"
                  >
                    <p
                      className="font-display text-sm font-bold tabular-nums"
                      style={{ color: s.color }}
                    >
                      {s.val}
                    </p>
                    <p className="text-[10px] text-[#66766D]">{s.label}</p>
                  </div>
                ))}
              </div>
            </Link>

            {/* Curation Progress Strip */}
            <div className="rounded-2xl border border-[#E4ECE5] bg-[#F7FAF7] p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#18231E]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#174C38]" />
                  Progres Kurasi PPL
                </span>
                <Link
                  to="/admin/curation"
                  className="text-[11px] font-semibold text-[#174C38] hover:underline"
                >
                  {bundle.overview.approvedReviews +
                    bundle.overview.correctedReviews}
                  /{bundle.overview.totalDiagnoses} terverifikasi
                </Link>
              </div>
              <div className="flex h-2 w-full overflow-hidden rounded-full bg-[#E3EAE4]">
                {bundle.overview.totalDiagnoses > 0 && (
                  <>
                    <div
                      className="h-full bg-[#229B69]"
                      style={{
                        width: `${(bundle.overview.approvedReviews / bundle.overview.totalDiagnoses) * 100}%`,
                      }}
                    />
                    <div
                      className="h-full bg-[#E6A23C]"
                      style={{
                        width: `${(bundle.overview.correctedReviews / bundle.overview.totalDiagnoses) * 100}%`,
                      }}
                    />
                    <div
                      className="h-full bg-[#D94B4B]"
                      style={{
                        width: `${(bundle.overview.rejectedReviews / bundle.overview.totalDiagnoses) * 100}%`,
                      }}
                    />
                  </>
                )}
              </div>
            </div>
          </div>
        </IntelligencePanel>

        {/* Priority Inspection Radar */}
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
                    className="flex items-center justify-between gap-3 rounded-2xl border border-[#E5ECE6] bg-[#F8FAF8] px-4 py-3 transition-colors hover:border-[#174C38]/35 hover:bg-white"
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
      </div>

      {/* 5. Recent Operational Activity Timeline */}
      <IntelligencePanel
        title="Aktivitas Operasional Terbaru"
        description="Jejak pemindaian daun, verifikasi kurator PPL, dan peringatan dini wilayah."
        icon={Activity}
        iconTone="forest"
      >
        <ActivityTimeline
          entries={activityEntries}
          emptyIcon={Activity}
          emptyTitle="Belum Ada Aktivitas Terbaru"
          emptyDescription="Riwayat pemindaian, verifikasi kurator, dan peringatan dini akan tercatat otomatis di sini."
        />
      </IntelligencePanel>
    </div>
  );
}
