import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  BarChart3,
  Clock,
  Compass,
  Eye,
  FileText,
  GitBranch,
  Globe,
  LayoutGrid,
  Monitor,
  MousePointerClick,
  RefreshCw,
  Smartphone,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';
import {
  fetchSiteAnalyticsReport,
  formatWibDateTime,
  TELEMETRY_UPDATE_EVENT,
  type AnalyticsTimeRange,
  type SiteAnalyticsReport,
} from '@/services/siteAnalyticsService';
import { cn } from '@/lib/utils';

type AnalyticsTabId =
  | 'overview'
  | 'traffic'
  | 'pages'
  | 'cta'
  | 'tunnel_weather'
  | 'funnel';

const ANALYTICS_TABS: Array<{
  id: AnalyticsTabId;
  label: string;
  icon: typeof LayoutGrid;
}> = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'traffic', label: 'Pengunjung & Trafik', icon: Users },
  { id: 'pages', label: 'Halaman Populer', icon: FileText },
  { id: 'cta', label: 'Klik & CTA', icon: MousePointerClick },
  { id: 'tunnel_weather', label: 'Lorong 3D & Cuaca', icon: Compass },
  { id: 'funnel', label: 'Alur Konversi Petani', icon: GitBranch },
];

const RANGE_LABELS: Record<AnalyticsTimeRange, string> = {
  '24h': '24 Jam Terakhir',
  '7d': '7 Hari Terakhir',
  '30d': '30 Hari Terakhir',
};

export function SuperAdminAnalyticsView() {
  const [range, setRange] = useState<AnalyticsTimeRange>('7d');
  const [activeTab, setActiveTab] = useState<AnalyticsTabId>('overview');
  const [report, setReport] = useState<SiteAnalyticsReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadReport = useCallback(
    async (silent = false) => {
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      try {
        const data = await fetchSiteAnalyticsReport(range);
        setReport(data);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [range]
  );

  useEffect(() => {
    void loadReport(false);
  }, [loadReport]);

  useEffect(() => {
    const onTelemetryUpdate = () => {
      void loadReport(true);
    };
    window.addEventListener(TELEMETRY_UPDATE_EVENT, onTelemetryUpdate);
    const poll = window.setInterval(() => {
      void loadReport(true);
    }, 30_000);
    return () => {
      window.removeEventListener(TELEMETRY_UPDATE_EVENT, onTelemetryUpdate);
      window.clearInterval(poll);
    };
  }, [loadReport]);

  const rangeLabel = RANGE_LABELS[range];

  return (
    <div className="space-y-5 min-w-0">
      {/* Executive Botanical Banner matching PANENPULSE Super Admin style */}
      <section className="relative overflow-hidden rounded-[26px] bg-gradient-to-r from-[#0B291E] via-[#174C38] to-[#1D6A4A] p-5 sm:p-6 text-white shadow-[0_14px_34px_rgba(16,59,45,0.16)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-[#B8E986]/18 blur-3xl"
        />
        <div className="relative z-10 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#B8E986]/35 bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#B8E986]">
              <BarChart3 className="h-3 w-3 shrink-0" />
              <span>
                Analitik Website Publik ·{' '}
                {report?.sourceMode === 'supabase'
                  ? 'Supabase Realtime'
                  : 'Telemetri Browser Aktif'}
              </span>
            </div>
            <h1 className="mt-2 font-display text-xl sm:text-2xl font-bold tracking-tight text-white">
              Statistik Pengunjung &amp; Interaksi Website
            </h1>
            <p className="mt-1 max-w-3xl text-xs sm:text-sm text-white/80">
              Analisis trafik &amp; interaksi pengunjung website publik
              PANENPULSE (terpisah dari aktivitas petugas) · WIB · Update:{' '}
              <span className="font-semibold text-[#B8E986]">
                {report?.updatedAtWib ?? '—'}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <select
              aria-label="Pilih rentang waktu analitik"
              value={range}
              onChange={(e) => setRange(e.target.value as AnalyticsTimeRange)}
              className="rounded-xl border border-white/25 bg-white/12 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur-sm focus:border-[#B8E986] focus:outline-none [&>option]:bg-[#174C38] [&>option]:text-white cursor-pointer"
            >
              <option value="24h">24 Jam Terakhir</option>
              <option value="7d">7 Hari Terakhir</option>
              <option value="30d">30 Hari Terakhir</option>
            </select>
            <button
              type="button"
              onClick={() => void loadReport(true)}
              aria-label="Segarkan data statistik"
              title="Segarkan data statistik"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/25 bg-white/12 text-white backdrop-blur-sm transition-colors hover:bg-white/22 cursor-pointer"
            >
              <RefreshCw
                className={cn('h-4 w-4', refreshing && 'animate-spin')}
              />
            </button>
          </div>
        </div>
      </section>

      {report?.schemaNotice && (
        <Alert tone="warning" title="Mode Telemetri Lokal Aktif">
          {report.schemaNotice}
        </Alert>
      )}

      {/* Horizontal Sub-Tab Navigation Pills (Monochrome Forest Emerald) */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {ANALYTICS_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition-all cursor-pointer',
                isActive
                  ? 'border-[#174C38] bg-[#174C38] text-white shadow-[0_6px_14px_rgba(23,76,56,0.22)]'
                  : 'border-[#E6E8E3] bg-white text-[#5E6D64] hover:border-[#174C38]/35 hover:text-[#18231D]'
              )}
            >
              <Icon
                className={cn(
                  'h-3.5 w-3.5',
                  isActive ? 'text-[#B8E986]' : 'text-[#718078]'
                )}
              />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {loading && !report ? (
        <div className="space-y-4">
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <Skeleton className="h-32 rounded-3xl" />
            <Skeleton className="h-32 rounded-3xl" />
            <Skeleton className="h-32 rounded-3xl" />
            <Skeleton className="h-32 rounded-3xl" />
          </div>
          <Skeleton className="h-80 rounded-3xl" />
        </div>
      ) : null}

      {/* ==================== TAB 1: OVERVIEW ==================== */}
      {report && activeTab === 'overview' && (
        <div className="space-y-5">
          {/* 4 KPI Cards */}
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#5E6D64]">
                  Pengunjung Aktif
                </span>
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#EAF4EE] text-[#174C38]">
                  <Users className="h-4.5 w-4.5" />
                </div>
              </div>
              <div className="mt-3 flex items-center gap-2.5">
                <p className="font-display text-3xl font-bold tabular-nums text-[#18231D]">
                  {report.activeVisitors5m}
                </p>
                <span className="inline-flex items-center gap-1 rounded-full border border-[#CBEAD7] bg-[#EFF8F2] px-2.5 py-0.5 text-[11px] font-semibold text-[#174C38]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#1D9A5C] animate-pulse" />
                  Live
                </span>
              </div>
              <p className="mt-2 text-xs text-[#718078]">5 menit terakhir</p>
            </Card>

            <Card className="p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#5E6D64]">
                  Pengunjung Unik
                </span>
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#EAF4EE] text-[#174C38]">
                  <UserCheck className="h-4.5 w-4.5" />
                </div>
              </div>
              <p className="mt-3 font-display text-3xl font-bold tabular-nums text-[#18231D]">
                {report.uniqueVisitors}
              </p>
              <p className="mt-2 text-xs text-[#718078]">
                <span className="font-semibold text-[#174C38]">Real-time</span>{' '}
                ({rangeLabel})
              </p>
            </Card>

            <Card className="p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#5E6D64]">
                  Halaman Dibuka
                </span>
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#EAF4EE] text-[#174C38]">
                  <Eye className="h-4.5 w-4.5" />
                </div>
              </div>
              <p className="mt-3 font-display text-3xl font-bold tabular-nums text-[#18231D]">
                {report.totalPageViews}
              </p>
              <p className="mt-2 text-xs text-[#718078]">
                <span className="font-semibold text-[#174C38]">Aktual</span>{' '}
                Views langsung
              </p>
            </Card>

            <Card className="p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#5E6D64]">
                  Total Klik &amp; CTA
                </span>
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#EAF4EE] text-[#174C38]">
                  <MousePointerClick className="h-4.5 w-4.5" />
                </div>
              </div>
              <p className="mt-3 font-display text-3xl font-bold tabular-nums text-[#18231D]">
                {report.totalCtaClicks}
              </p>
              <p className="mt-2 text-xs text-[#718078]">
                Tombol, tautan &amp; Lorong 3D
              </p>
            </Card>
          </div>

          {/* Traffic Trend Chart (8 cols) + Visit Quality Card (4 cols) */}
          <div className="grid gap-5 lg:grid-cols-12">
            <Card className="p-5 sm:p-6 lg:col-span-8 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="font-display text-sm sm:text-base font-bold uppercase tracking-wide text-[#18231D]">
                    Tren Lalu Lintas ({rangeLabel})
                  </h2>
                  <p className="mt-0.5 text-xs text-[#5E6D64]">
                    Perbandingan jumlah pengunjung unik dan page views aktual
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#CBEAD7] bg-[#EFF8F2] px-3 py-1 text-[11px] font-semibold text-[#174C38]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#1D9A5C]" />
                  Live Tracking
                </span>
              </div>

              <div className="h-[270px] w-full min-w-0">
                <ResponsiveContainer width="100%" height={270} minWidth={0}>
                  <BarChart
                    data={report.trafficTrend}
                    barGap={6}
                    barCategoryGap="24%"
                    margin={{ top: 10, right: 12, left: -12, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="#E6E8E3"
                    />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: '#718078' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: '#718078' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: 'rgba(29, 154, 92, 0.08)' }}
                      contentStyle={{
                        borderRadius: 14,
                        border: '1px solid #DCE5DF',
                        fontSize: 12,
                      }}
                    />
                    <Bar
                      dataKey="pageViews"
                      name="Halaman Dibuka"
                      fill="#1D9A5C"
                      barSize={range === '30d' ? 10 : range === '24h' ? 12 : 24}
                      radius={[8, 8, 0, 0]}
                      isAnimationActive={false}
                    />
                    <Bar
                      dataKey="uniqueVisitors"
                      name="Pengunjung Unik"
                      fill="#8EC99A"
                      barSize={range === '30d' ? 10 : range === '24h' ? 12 : 24}
                      radius={[8, 8, 0, 0]}
                      isAnimationActive={false}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E6E8E3] pt-3 text-xs text-[#5E6D64]">
                <div className="flex items-center gap-4">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <span className="h-2.5 w-2.5 rounded-sm bg-[#1D9A5C]" />
                    Halaman Dibuka
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <span className="h-2.5 w-2.5 rounded-sm bg-[#8EC99A]" />
                    Pengunjung Unik
                  </span>
                </div>
                <span className="text-[11px] text-[#718078]">
                  Zona waktu: Asia/Jakarta (WIB)
                </span>
              </div>
            </Card>

            {/* Visit Quality Card */}
            <Card className="p-5 sm:p-6 lg:col-span-4 space-y-4">
              <div>
                <h2 className="font-display text-sm sm:text-base font-bold uppercase tracking-wide text-[#18231D]">
                  Kualitas Kunjungan
                </h2>
                <p className="mt-0.5 text-xs text-[#5E6D64]">
                  Tingkat retensi dan atensi pengunjung aktif
                </p>
              </div>

              <div className="rounded-2xl border border-[#E6E8E3] bg-[#F6F7F4] p-4 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#5E6D64]">
                    Rata-rata Waktu Aktif
                  </span>
                  <Clock className="h-4 w-4 text-[#174C38]" />
                </div>
                <p className="font-display text-2xl font-bold tabular-nums text-[#18231D]">
                  {report.avgActiveSecondsPerSession}{' '}
                  <span className="text-sm font-semibold text-[#5E6D64]">
                    Detik / Sesi
                  </span>
                </p>
                <p className="text-[11px] leading-relaxed text-[#718078]">
                  Waktu tab aktif, dijeda otomatis saat pengguna beralih
                  aplikasi
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-2xl border border-[#E6E8E3] bg-[#F6F7F4] p-3">
                  <p className="text-[11px] font-medium text-[#5E6D64]">
                    Halaman / Sesi
                  </p>
                  <p className="mt-1 font-display text-xl font-bold tabular-nums text-[#174C38]">
                    {report.pagesPerSession}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#E6E8E3] bg-[#F6F7F4] p-3">
                  <p className="text-[11px] font-medium text-[#5E6D64]">
                    Rasio Pentalan
                  </p>
                  <p className="mt-1 font-display text-xl font-bold tabular-nums text-[#18231D]">
                    {report.bounceRatePct}%
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-[#E6E8E3] bg-[#F6F7F4] p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold text-[#18231D]">
                  <span className="inline-flex items-center gap-1.5">
                    <Monitor className="h-3.5 w-3.5 text-[#174C38]" />
                    Desktop {report.desktopSharePct}%
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[#5E6D64]">
                    <Smartphone className="h-3.5 w-3.5 text-[#1D9A5C]" />
                    Mobile {report.mobileSharePct}%
                  </span>
                </div>
                <div className="flex h-2 w-full overflow-hidden rounded-full bg-[#EAECE7]">
                  <div
                    style={{ width: `${report.desktopSharePct}%` }}
                    className="bg-[#174C38] transition-all"
                  />
                  <div
                    style={{ width: `${report.mobileSharePct}%` }}
                    className="bg-[#8EC99A] transition-all"
                  />
                </div>
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* ==================== TAB 2: PENGUNJUNG & TRAFIK ==================== */}
      {report && activeTab === 'traffic' && (
        <div className="grid gap-5 lg:grid-cols-12">
          <Card className="p-5 sm:p-6 lg:col-span-5 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF4EE] text-[#174C38]">
                <Globe className="h-4.5 w-4.5" />
              </div>
              <div>
                <h2 className="font-display text-sm font-bold text-[#18231D]">
                  Sumber Kunjungan (Referrer)
                </h2>
                <p className="text-[11px] text-[#5E6D64]">
                  Asal trafik masuk ke halaman publik PANENPULSE
                </p>
              </div>
            </div>

            {report.referrerBreakdown.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-[#DCE5DF] bg-[#F6F7F4] p-4 text-center text-xs text-[#5E6D64]">
                Belum ada catatan kunjungan publik pada rentang waktu ini.
              </p>
            ) : (
              <div className="space-y-3">
                {report.referrerBreakdown.map((item) => (
                  <div key={item.source} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#18231D] truncate">
                        {item.source}
                      </span>
                      <span className="shrink-0 font-bold tabular-nums text-[#174C38]">
                        {item.visits} views ({item.sharePct}%)
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-[#EAECE7]">
                      <div
                        style={{ width: `${Math.max(4, item.sharePct)}%` }}
                        className="h-full rounded-full bg-gradient-to-r from-[#174C38] to-[#1D9A5C]"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-5 sm:p-6 lg:col-span-7 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-sm font-bold text-[#18231D]">
                  Sesi Pengunjung Publik Terbaru
                </h2>
                <p className="text-[11px] text-[#5E6D64]">
                  Anonimisasi ID pengunjung — tidak mencatat identitas pribadi
                </p>
              </div>
              <Badge tone="healthy">
                {report.recentSessions.length} sesi
              </Badge>
            </div>

            {report.recentSessions.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#DCE5DF] bg-[#F6F7F4] p-6 text-center text-xs text-[#5E6D64]">
                Belum ada sesi pengunjung publik terekam. Buka beranda{' '}
                <Link to="/" className="font-semibold text-[#174C38] underline">
                  /
                </Link>{' '}
                untuk melihat sesi muncul secara otomatis.
              </div>
            ) : (
              <div className="space-y-2.5">
                {report.recentSessions.map((session) => (
                  <div
                    key={session.sessionId}
                    className="flex flex-col gap-2 rounded-2xl border border-[#E6E8E3] bg-[#F6F7F4] px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-xs font-bold text-[#18231D]">
                          {session.visitorTag}
                        </span>
                        <Badge tone="neutral">
                          {session.deviceType === 'mobile'
                            ? 'Mobile'
                            : 'Desktop'}
                        </Badge>
                        <code className="rounded bg-white px-1.5 py-0.5 text-[10px] text-[#174C38]">
                          {session.entryPath}
                        </code>
                      </div>
                      <p className="text-[11px] text-[#5E6D64]">
                        {session.pageViews} halaman · {session.ctaClicks} klik
                        CTA · {session.activeSeconds} dtk aktif
                      </p>
                    </div>
                    <span className="shrink-0 text-[11px] text-[#718078]">
                      {formatWibDateTime(session.lastSeenAt)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* ==================== TAB 3: HALAMAN POPULER ==================== */}
      {report && activeTab === 'pages' && (
        <Card className="p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm sm:text-base font-bold text-[#18231D]">
                Peringkat Halaman Publik Terpopuler
              </h2>
              <p className="text-xs text-[#5E6D64]">
                Berdasarkan total tampilan halaman langsung selama {rangeLabel}
              </p>
            </div>
            <Badge tone="forest">{report.popularPages.length} rute aktif</Badge>
          </div>

          {report.popularPages.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#DCE5DF] bg-[#F6F7F4] p-8 text-center text-xs text-[#5E6D64]">
              Belum ada tampilan halaman publik tercatat pada rentang waktu ini.
            </div>
          ) : (
            <div className="space-y-3">
              {report.popularPages.map((page, index) => (
                <div
                  key={page.path}
                  className="rounded-2xl border border-[#E6E8E3] bg-[#F6F7F4] p-3.5 space-y-2"
                >
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#174C38] font-display text-xs font-bold text-[#B8E986]">
                        #{index + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-display text-sm font-bold text-[#18231D]">
                          {page.title}
                        </p>
                        <code className="text-[11px] text-[#174C38]">
                          {page.path}
                        </code>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      <span className="font-bold tabular-nums text-[#174C38]">
                        {page.views} views ({page.sharePct}%)
                      </span>
                      <span className="text-[#5E6D64] tabular-nums">
                        {page.uniqueVisitors} unik
                      </span>
                      <span className="text-[#5E6D64] tabular-nums">
                        {page.avgActiveSeconds} dtk/view
                      </span>
                    </div>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-[#EAECE7]">
                    <div
                      style={{ width: `${Math.max(4, page.sharePct)}%` }}
                      className="h-full rounded-full bg-gradient-to-r from-[#174C38] to-[#1D9A5C]"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* ==================== TAB 4: KLIK & CTA ==================== */}
      {report && activeTab === 'cta' && (
        <div className="grid gap-5 lg:grid-cols-12">
          <Card className="p-5 sm:p-6 lg:col-span-8 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-sm sm:text-base font-bold text-[#18231D]">
                  Tombol &amp; Tautan CTA Paling Banyak Diklik
                </h2>
                <p className="text-xs text-[#5E6D64]">
                  Rekaman interaksi tombol di halaman publik ({rangeLabel})
                </p>
              </div>
              <Badge tone="healthy">{report.totalCtaClicks} total klik</Badge>
            </div>

            {report.topCtas.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#DCE5DF] bg-[#F6F7F4] p-8 text-center text-xs text-[#5E6D64]">
                Belum ada klik CTA publik terekam. Interaksi tombol di beranda
                atau halaman publik akan tercatat otomatis di sini.
              </div>
            ) : (
              <div className="space-y-2.5">
                {report.topCtas.map((cta) => (
                  <div
                    key={`${cta.label}-${cta.path}`}
                    className="rounded-2xl border border-[#E6E8E3] bg-[#F6F7F4] p-3.5 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-xs sm:text-sm font-bold text-[#18231D]">
                          {cta.label}
                        </p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-[#5E6D64]">
                          <Badge tone="neutral">{cta.category}</Badge>
                          <code>{cta.path}</code>
                        </div>
                      </div>
                      <span className="shrink-0 text-xs font-bold tabular-nums text-[#174C38]">
                        {cta.clicks} klik ({cta.sharePct}%)
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-[#EAECE7]">
                      <div
                        style={{ width: `${Math.max(4, cta.sharePct)}%` }}
                        className="h-full rounded-full bg-gradient-to-r from-[#174C38] to-[#1D9A5C]"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-5 sm:p-6 lg:col-span-4 space-y-4">
            <div>
              <h2 className="font-display text-sm font-bold text-[#18231D]">
                Kategori Interaksi
              </h2>
              <p className="text-[11px] text-[#5E6D64]">
                Pengelompokan jenis tombol yang diklik pengunjung
              </p>
            </div>
            {report.ctaCategoryBreakdown.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-[#DCE5DF] bg-[#F6F7F4] p-4 text-center text-xs text-[#5E6D64]">
                Belum ada data kategori klik.
              </p>
            ) : (
              <div className="space-y-3">
                {report.ctaCategoryBreakdown.map((cat) => (
                  <div key={cat.category} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#18231D]">
                        {cat.category}
                      </span>
                      <span className="font-bold tabular-nums text-[#174C38]">
                        {cat.clicks} ({cat.sharePct}%)
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-[#EAECE7]">
                      <div
                        style={{ width: `${Math.max(5, cat.sharePct)}%` }}
                        className="h-full rounded-full bg-gradient-to-r from-[#174C38] to-[#1D9A5C]"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* ==================== TAB 5: LORONG 3D & CUACA ==================== */}
      {report && activeTab === 'tunnel_weather' && (
        <div className="space-y-4">
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="p-4 sm:p-5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#5E6D64]">
                Kunjungan Lorong 3D
              </span>
              <p className="mt-2 font-display text-3xl font-bold tabular-nums text-[#174C38]">
                {report.tunnelAndWeather.tunnelViews}
              </p>
              <p className="mt-1 text-xs text-[#718078]">
                Rute beranda <code>/</code> ({report.tunnelAndWeather.avgTunnelSeconds}{' '}
                dtk rata-rata)
              </p>
            </Card>
            <Card className="p-4 sm:p-5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#5E6D64]">
                Interaksi di Lorong 3D
              </span>
              <p className="mt-2 font-display text-3xl font-bold tabular-nums text-[#18231D]">
                {report.tunnelAndWeather.tunnelInteractions}
              </p>
              <p className="mt-1 text-xs text-[#718078]">
                Klik stasiun, kuis &amp; tombol CTA
              </p>
            </Card>
            <Card className="p-4 sm:p-5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#5E6D64]">
                Prakiraan Cuaca Publik
              </span>
              <p className="mt-2 font-display text-3xl font-bold tabular-nums text-[#18231D]">
                {report.tunnelAndWeather.weatherViews}
              </p>
              <p className="mt-1 text-xs text-[#718078]">
                Tampilan rute <code>/cuaca</code>
              </p>
            </Card>
            <Card className="p-4 sm:p-5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#5E6D64]">
                Penyakit &amp; Edukasi
              </span>
              <p className="mt-2 font-display text-3xl font-bold tabular-nums text-[#18231D]">
                {report.tunnelAndWeather.diseaseViews +
                  report.tunnelAndWeather.educationViews}
              </p>
              <p className="mt-1 text-xs text-[#718078]">
                {report.tunnelAndWeather.diseaseViews} katalog ·{' '}
                {report.tunnelAndWeather.educationViews} edukasi
              </p>
            </Card>
          </div>

          <Card className="p-5 sm:p-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="font-display text-sm sm:text-base font-bold text-[#18231D]">
                Pemantauan Showcase Edukasi 3D &amp; Informasi Cuaca Publik
              </h3>
              <p className="mt-1 text-xs text-[#5E6D64]">
                Halaman Lorong 3D, Info Penyakit, dan Cuaca Publik berfungsi
                sebagai pintu edukasi utama sebelum petani mendaftar akun.
              </p>
            </div>
            <Link
              to="/"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#DCE5DF] bg-[#F6F7F4] px-4 py-2 text-xs font-semibold text-[#174C38] hover:bg-[#EAF4EE] transition-colors"
            >
              <span>Buka Halaman Publik</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </Card>
        </div>
      )}

      {/* ==================== TAB 6: ALUR KONVERSI PETANI ==================== */}
      {report && activeTab === 'funnel' && (
        <Card className="p-5 sm:p-6 space-y-5">
          <div>
            <h2 className="font-display text-sm sm:text-base font-bold text-[#18231D]">
              Alur Konversi Pengunjung ke Portal Petani ({rangeLabel})
            </h2>
            <p className="mt-0.5 text-xs text-[#5E6D64]">
              Perjalanan pengunjung unik dari halaman depan hingga masuk
              dashboard kebun &amp; diagnosis AI
            </p>
          </div>

          <div className="space-y-4">
            {report.conversionFunnel.map((stage, idx) => (
              <div
                key={stage.id}
                className="rounded-2xl border border-[#E6E8E3] bg-[#F6F7F4] p-4 space-y-2.5"
              >
                <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#174C38] font-display text-xs font-bold text-[#B8E986]">
                      {idx + 1}
                    </span>
                    <div>
                      <p className="font-display text-sm font-bold text-[#18231D]">
                        {stage.label}
                      </p>
                      <p className="text-[11px] text-[#5E6D64]">
                        {stage.description}
                      </p>
                    </div>
                  </div>
                  <div className="text-left sm:text-right shrink-0">
                    <p className="font-display text-lg font-bold tabular-nums text-[#174C38]">
                      {stage.visitors} pengunjung
                    </p>
                    <p className="text-[11px] font-semibold text-[#5E6D64]">
                      {stage.conversionPct}% dari awal
                    </p>
                  </div>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-[#EAECE7]">
                  <div
                    style={{
                      width: `${stage.visitors > 0 ? Math.max(6, stage.conversionPct) : 0}%`,
                    }}
                    className="h-full rounded-full bg-gradient-to-r from-[#174C38] to-[#1D9A5C] transition-all"
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
