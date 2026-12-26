import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  Camera,
  ChevronRight,
  CloudSun,
  Droplets,
  FileText,
  Leaf,
  Map as MapIcon,
  ScanLine,
  ShieldCheck,
  Sprout,
  Thermometer,
  Video,
  Wind,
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
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { DISEASE_GUIDES } from '@/data/diseases';
import { cn } from '@/lib/utils';
import type { AdminDashboardBundle } from '@/services/adminService';
import {
  assessEnvironmentalDiseaseRisk,
  fetchBmkgWeatherForLocationName,
} from '@/services/weatherService';
import type { WeatherSnapshot } from '@/types/domain';
import {
  ADMIN_CHART_TOOLTIP_STYLE,
  DISEASE_SEMANTIC_META,
  getFarmRiskMeta,
} from './adminTokens';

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
  const [weather, setWeather] = useState<WeatherSnapshot | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(true);
  const [climateTab, setClimateTab] = useState<'temp' | 'humidity'>('humidity');

  useEffect(() => {
    let active = true;
    setWeatherLoading(true);
    fetchBmkgWeatherForLocationName(effectiveRegion)
      .then((snap) => {
        if (active) setWeather(snap);
      })
      .catch(() => {
        if (active) setWeather(null);
      })
      .finally(() => {
        if (active) setWeatherLoading(false);
      });
    return () => {
      active = false;
    };
  }, [effectiveRegion]);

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
      return { label: 'Prioritas Kritis', dot: '#F87171', badge: 'bg-rose-50 text-rose-700 ring-rose-200' };
    }
    if (riskCounts.waspada > 0) {
      return { label: 'Perlu Pantauan', dot: '#FBBF24', badge: 'bg-amber-50 text-amber-800 ring-amber-200' };
    }
    if (bundle.overview.totalDiagnoses > 0 && (healthyRatePct ?? 0) >= 80) {
      return { label: 'Optimal', dot: '#4ADE80', badge: 'bg-emerald-50 text-emerald-700 ring-emerald-200' };
    }
    return { label: 'Siap Pantau', dot: '#B8E986', badge: 'bg-[#EEF8E4] text-[#174C38] ring-[#C9E8AE]' };
  }, [riskCounts, bundle.overview.totalDiagnoses, healthyRatePct]);

  const currentWeather = weather?.current ?? null;

  const envRisk = useMemo(() => {
    if (!currentWeather) return null;
    return assessEnvironmentalDiseaseRisk(
      currentWeather.temperatureC,
      currentWeather.relativeHumidity,
      currentWeather.precipitationMm
    );
  }, [currentWeather]);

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

  const bmkgCurveData = useMemo(() => {
    if (!weather?.hourlyForecast?.length) return [];
    return weather.hourlyForecast.slice(0, 8).map((pt) => {
      const dt = new Date(pt.time);
      const label = Number.isNaN(dt.getTime())
        ? pt.time.slice(11, 16)
        : dt.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
      return {
        jam: label,
        suhu: Math.round(pt.temperatureC * 10) / 10,
        kelembapan: Math.round(pt.relativeHumidity),
      };
    });
  }, [weather]);

  const priorityFarms = useMemo(() => {
    const order = { kritis: 0, waspada: 1, belum_dipindai: 2, sehat: 3 };
    return [...bundle.farms]
      .sort((a, b) => order[a.riskLevel] - order[b.riskLevel])
      .slice(0, 4);
  }, [bundle.farms]);

  const recentUpdates = useMemo(() => {
    const items: Array<{
      id: string;
      title: string;
      subtitle: string;
      tag: string;
      tagClass: string;
      iconBg: string;
      iconColor: string;
      icon: typeof Activity;
      to: string;
    }> = [];

    for (const review of bundle.reviews.slice(0, 3)) {
      const cls = review.verifiedClass ?? review.predictedClass;
      const isVerified = review.reviewStatus !== 'pending';
      items.push({
        id: `rev-${review.diagnosisId}`,
        title: `${DISEASE_GUIDES[cls].indonesianName.split(' (')[0]} (${Math.round(review.confidence * 100)}%)`,
        subtitle: `${review.farmerName}${review.farmName ? ` · ${review.farmName}` : ''}`,
        tag: isVerified ? 'Terkurasi' : 'Scan Baru',
        tagClass: isVerified ? 'text-[#177A49]' : 'text-[#0E7490]',
        iconBg: isVerified ? 'bg-[#E6F7EE]' : 'bg-[#E8F4FA]',
        iconColor: isVerified ? 'text-[#1D9A5C]' : 'text-[#0284C7]',
        icon: isVerified ? ShieldCheck : ScanLine,
        to: '/admin/curation',
      });
    }

    for (const alert of bundle.broadcasts.slice(0, 2)) {
      items.push({
        id: `alert-${alert.id}`,
        title: alert.title,
        subtitle: `Target: ${alert.targetRegion}`,
        tag: alert.isActive ? 'Aktif' : 'Arsip',
        tagClass: alert.severity === 'danger' ? 'text-rose-600' : 'text-amber-700',
        iconBg: alert.severity === 'danger' ? 'bg-rose-50' : 'bg-amber-50',
        iconColor: alert.severity === 'danger' ? 'text-rose-600' : 'text-amber-600',
        icon: AlertTriangle,
        to: '/admin/alerts',
      });
    }

    return items.slice(0, 3);
  }, [bundle.reviews, bundle.broadcasts]);

  const [regionPrimary, regionSecondary] = useMemo(() => {
    const parts = effectiveRegion.split(',').map((s) => s.trim());
    return [parts[0] || effectiveRegion, parts.slice(1).join(', ') || 'Portal Dinas Pertanian & PPL'];
  }, [effectiveRegion]);

  const windMs = currentWeather ? (currentWeather.windSpeedKmh / 3.6).toFixed(1) : null;

  return (
    <div className="min-w-0 space-y-5">
      {/* =====================================================================
       * 1. CLEAN TOP COMMAND HEADER (Zero redundant eyebrow, zero em-dash)
       * =================================================================== */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl sm:text-[30px] font-bold tracking-tight text-[#102C20]">
            Regional Agricultural Overview
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-[#5B6C63]">
            Pantauan kondisi kebun, mikroklimat BMKG, dan analitik CCTV AI untuk wilayah {effectiveRegion}.
          </p>
        </div>

        <div className="hidden lg:flex flex-wrap items-center gap-2 shrink-0">
          <Link to="/admin/map">
            <Button
              type="button"
              size="sm"
              className="rounded-full px-4 shadow-[0_12px_28px_-10px_rgba(23,76,56,0.48)]"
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
              className="rounded-full border-[#C4E4D1] bg-[#EDF8F2] px-4 text-[#174C38] shadow-xs hover:bg-[#DFF3E8]"
              leftIcon={<Video className="h-3.5 w-3.5 text-[#1D9A5C]" />}
            >
              CCTV Satgas AI
            </Button>
          </Link>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="rounded-full border-[#D6E0D8] bg-white px-4 shadow-xs hover:bg-[#F7FAF7]"
            leftIcon={<FileText className="h-3.5 w-3.5 text-[#174C38]" />}
            onClick={onPrintPdf}
          >
            PDF A4
          </Button>
        </div>
      </div>

      {/* =====================================================================
       * 2. CINEMATIC ENVIRONMENTAL HERO BANNER (PlantX Luxury Glass DNA)
       *    Powered 100% by real BMKG telemetry + real regional Supabase counts
       * =================================================================== */}
      <section className="relative overflow-hidden rounded-[28px] border border-white/80 bg-[#0D2117] shadow-[0_24px_60px_-22px_rgba(14,34,24,0.36)]">
        <img
          src="/images/admin-hero-crops.jpg"
          alt={`Panorama lahan hortikultura ${effectiveRegion}`}
          onError={(e) => {
            const img = e.currentTarget;
            if (img.dataset.fallbackApplied) return;
            img.dataset.fallbackApplied = '1';
            img.src = '/images/tomato-greenhouse-hd.jpg';
          }}
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        {/* Sculpted editorial gradients for crystal-clear glass telemetry & white typography */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#0A1A12]/40 via-transparent to-[#07140D]/88" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#07140D]/55 via-transparent to-[#07140D]/35" />

        <div className="relative z-10 flex min-h-[260px] sm:min-h-[300px] flex-col justify-between p-4 sm:p-6">
          {/* Top Row: 3 Liquid-Glass Live BMKG Telemetry Tiles + Live Source Pill */}
          <div className="flex flex-wrap items-start justify-between gap-2.5 sm:gap-3">
            <div className="grid w-full grid-cols-3 gap-1.5 sm:w-auto sm:gap-3">
              {/* Tile 1: Temperature & Condition */}
              <div className="min-w-0 rounded-2xl border border-white/25 bg-[#11241B]/48 px-2.5 py-2 sm:px-3.5 sm:py-2.5 text-white backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.22)]">
                <div className="flex items-center gap-1 text-[10px] sm:text-[10.5px] font-medium text-white/80">
                  <CloudSun className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0 text-[#FDE047]" />
                  <span className="truncate sm:hidden">Cuaca</span>
                  <span className="hidden sm:inline">Cuaca Saat Ini</span>
                </div>
                <p className="mt-1 font-display text-lg sm:text-2xl font-bold leading-none tabular-nums whitespace-nowrap">
                  {currentWeather ? `${Math.round(currentWeather.temperatureC)}°C` : weatherLoading ? '...' : '-'}
                </p>
                <p className="mt-1 truncate text-[9.5px] sm:text-[10px] text-white/75">
                  {currentWeather ? currentWeather.conditionLabel : 'BMKG Wilayah'}
                </p>
              </div>

              {/* Tile 2: Relative Humidity */}
              <div className="min-w-0 rounded-2xl border border-white/25 bg-[#11241B]/48 px-2.5 py-2 sm:px-3.5 sm:py-2.5 text-white backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.22)]">
                <div className="flex items-center gap-1 text-[10px] sm:text-[10.5px] font-medium text-white/80">
                  <Droplets className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0 text-[#B8E986]" />
                  <span className="truncate sm:hidden">Lembap</span>
                  <span className="hidden sm:inline">Kelembapan</span>
                </div>
                <p className="mt-1 font-display text-lg sm:text-2xl font-bold leading-none tabular-nums whitespace-nowrap">
                  {currentWeather ? `${Math.round(currentWeather.relativeHumidity)}%` : weatherLoading ? '...' : '-'}
                </p>
                <p className="mt-1 truncate text-[9.5px] sm:text-[10px] text-white/75">
                  RH Udara
                </p>
              </div>

              {/* Tile 3: Wind Speed */}
              <div className="min-w-0 rounded-2xl border border-white/25 bg-[#11241B]/48 px-2.5 py-2 sm:px-3.5 sm:py-2.5 text-white backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.22)]">
                <div className="flex items-center gap-1 text-[10px] sm:text-[10.5px] font-medium text-white/80">
                  <Wind className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0 text-[#7DD3FC]" />
                  <span className="truncate">Angin</span>
                </div>
                <p className="mt-1 font-display text-base sm:text-2xl font-bold leading-none tabular-nums whitespace-nowrap">
                  {windMs ? `${windMs} m/s` : weatherLoading ? '...' : '-'}
                </p>
                <p className="mt-1 truncate text-[9.5px] sm:text-[10px] text-white/75">
                  Sirkulasi
                </p>
              </div>
            </div>

            <div className="hidden sm:inline-flex items-center gap-2 rounded-full border border-white/25 bg-[#0C1D14]/50 px-3 py-1.5 text-[11px] font-semibold text-white backdrop-blur-md">
              <span className="h-2 w-2 rounded-full bg-[#B8E986]" />
              <span>BMKG Terhubung · {regionPrimary}</span>
            </div>
          </div>

          {/* Bottom Row: Regional Sector Identity (Left) + 3 Crisp Typographic Metrics (Right) */}
          <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#D6F5B4]">{regionSecondary}</p>
              <h2 className="mt-0.5 font-display text-2xl sm:text-[32px] font-bold leading-tight tracking-tight text-white">
                Sektor {regionPrimary}
              </h2>
              <p className="mt-1 text-xs text-white/80">
                {bundle.overview.totalFarms} Kebun Terdaftar · {bundle.overview.totalDiagnoses} Pemindaian Daun · {activeAlertsCount} Peringatan Aktif
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3 sm:gap-8 text-white">
              <Link to="/admin/farms" className="group min-w-0">
                <p className="text-[10.5px] sm:text-[11px] text-white/75 group-hover:text-[#B8E986] transition-colors truncate">
                  Total Kebun
                </p>
                <p className="mt-0.5 font-display text-lg sm:text-2xl font-bold tabular-nums">
                  {bundle.overview.totalFarms}
                </p>
              </Link>
              <Link to="/admin/curation" className="group min-w-0">
                <p className="text-[10.5px] sm:text-[11px] text-white/75 group-hover:text-[#B8E986] transition-colors truncate">
                  Terkurasi PPL
                </p>
                <p className="mt-0.5 font-display text-lg sm:text-2xl font-bold tabular-nums">
                  {bundle.overview.approvedReviews + bundle.overview.correctedReviews}
                </p>
              </Link>
              <Link to="/admin/alerts" className="group min-w-0">
                <p className="text-[10.5px] sm:text-[11px] text-white/75 group-hover:text-[#B8E986] transition-colors truncate">
                  Status
                </p>
                <p className="mt-0.5 inline-flex items-center gap-1.5 font-display text-sm sm:text-xl font-bold whitespace-nowrap">
                  <span
                    className="h-2 w-2 sm:h-2.5 sm:w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: regionStatusMeta.dot }}
                  />
                  <span>{regionStatusMeta.label}</span>
                </p>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
       * 3. 3-COLUMN LUXURY BENTO INTELLIGENCE ROW
       *    (Distribusi AI Daun | Mikroklimat BMKG | Kamera CCTV Live)
       * =================================================================== */}
      <div className="grid min-w-0 gap-4 lg:grid-cols-12">
        {/* Card 1: Disease Distribution Intelligence (like Soil Intelligence) */}
        <div className="min-w-0 overflow-hidden flex flex-col justify-between rounded-[26px] border border-white bg-white p-5 shadow-[0_18px_42px_-20px_rgba(16,44,32,0.14)] ring-1 ring-[#E5ECE6] lg:col-span-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold text-[#102C20]">
                Analitik Daun AI
              </h3>
              <p className="mt-0.5 text-xs text-[#6B7A72]">
                Distribusi 6 kelas penyakit terverifikasi
              </p>
            </div>
            <Link
              to="/admin/reports"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F1F8EA] text-[#174C38] transition-colors hover:bg-[#B8E986]"
              aria-label="Buka laporan distribusi"
            >
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="my-4 h-36 w-full">
            {bundle.overview.totalDiagnoses > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartDistributionData}
                  margin={{ top: 6, right: 4, left: -24, bottom: 0 }}
                >
                  <CartesianGrid vertical={false} strokeDasharray="3 4" stroke="#EEF3EC" />
                  <XAxis
                    dataKey="name"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 9.5, fill: '#6B7A72' }}
                    interval={0}
                  />
                  <YAxis
                    allowDecimals={false}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 10, fill: '#8B9690' }}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(29, 154, 92, 0.06)', radius: 8 }}
                    contentStyle={ADMIN_CHART_TOOLTIP_STYLE}
                  />
                  <Bar dataKey="jumlah" name="Jumlah" maxBarSize={28} radius={[8, 8, 3, 3]}>
                    {chartDistributionData.map((entry) => (
                      <Cell key={entry.diseaseClass} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              /* Clean luminous botanical baseline when 0 scans exist (never a dull empty gray box) */
              <div className="relative flex h-full flex-col justify-between overflow-hidden rounded-2xl bg-gradient-to-b from-[#F9FCF6] to-[#EFF7E8] p-3.5 ring-1 ring-[#E3EEDB]">
                <svg viewBox="0 0 260 72" className="h-20 w-full" aria-hidden="true">
                  <defs>
                    <linearGradient id="ov-ai-wave" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#B8E986" stopOpacity="0.65" />
                      <stop offset="100%" stopColor="#B8E986" stopOpacity="0.02" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M6 54 L46 46 L86 48 L128 36 L172 32 L212 24 L250 20 L250 68 L6 68 Z"
                    fill="url(#ov-ai-wave)"
                  />
                  <path
                    d="M6 54 L46 46 L86 48 L128 36 L172 32 L212 24 L250 20"
                    fill="none"
                    stroke="#7BC642"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <circle cx="250" cy="20" r="6" fill="#B8E986" fillOpacity="0.45" />
                  <circle cx="250" cy="20" r="3.5" fill="#174C38" stroke="#FFFFFF" strokeWidth="1.5" />
                </svg>
                <div className="flex items-center justify-between text-[11px] text-[#4C5E53]">
                  <span className="font-semibold text-[#174C38]">Model ONNX 6 Kelas Siap</span>
                  <span>Menunggu sampel</span>
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2 border-t border-[#EFF3EE] pt-3">
            <div>
              <p className="text-[10.5px] text-[#7A8A81]">Total Scan</p>
              <p className="font-display text-base font-bold tabular-nums text-[#102C20]">
                {bundle.overview.totalDiagnoses}
              </p>
            </div>
            <div>
              <p className="text-[10.5px] text-[#7A8A81]">Daun Sehat</p>
              <p className="font-display text-base font-bold tabular-nums text-[#1D9A5C]">
                {healthyRatePct !== null ? `${healthyRatePct}%` : '0%'}
              </p>
            </div>
            <div>
              <p className="text-[10.5px] text-[#7A8A81]">Antrean PPL</p>
              <p className="font-display text-base font-bold tabular-nums text-[#102C20]">
                {bundle.overview.pendingReviews}
              </p>
            </div>
          </div>
        </div>

        {/* Card 2: Live BMKG Microclimate Curve (like ClimateIQ with glowing lime curve & 3 status pills) */}
        <div className="min-w-0 overflow-hidden flex flex-col justify-between rounded-[26px] border border-white bg-white p-5 shadow-[0_18px_42px_-20px_rgba(16,44,32,0.14)] ring-1 ring-[#E5ECE6] lg:col-span-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold text-[#102C20]">
                Mikroklimat BMKG
              </h3>
              <p className="mt-0.5 text-xs text-[#6B7A72]">
                Prakiraan suhu &amp; kelembapan wilayah
              </p>
            </div>
            <div className="text-right">
              <p className="text-[10px] font-medium text-[#7A8A81]">Suhu Aktual</p>
              <p className="font-display text-base font-bold tabular-nums text-[#102C20]">
                {currentWeather ? `${Math.round(currentWeather.temperatureC)}°C` : '-'}
              </p>
            </div>
          </div>

          <div className="my-3 h-36 w-full">
            {bmkgCurveData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={bmkgCurveData}
                  margin={{ top: 8, right: 8, left: -24, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="bmkg-lime-grad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#8EDB4B" stopOpacity="0.42" />
                      <stop offset="100%" stopColor="#8EDB4B" stopOpacity="0.02" />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} strokeDasharray="3 4" stroke="#EFF3EC" />
                  <XAxis
                    dataKey="jam"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 10, fill: '#7A8A81' }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 10, fill: '#8B9690' }}
                    domain={climateTab === 'humidity' ? [40, 100] : ['auto', 'auto']}
                  />
                  <Tooltip contentStyle={ADMIN_CHART_TOOLTIP_STYLE} />
                  <Area
                    type="monotone"
                    dataKey={climateTab === 'humidity' ? 'kelembapan' : 'suhu'}
                    name={climateTab === 'humidity' ? 'Kelembapan (%)' : 'Suhu (°C)'}
                    stroke="#74C43B"
                    strokeWidth={2.6}
                    fill="url(#bmkg-lime-grad)"
                    activeDot={{ r: 5, fill: '#174C38', stroke: '#B8E986', strokeWidth: 3 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center rounded-2xl bg-[#F7FAF5] text-xs text-[#6B7A72]">
                {weatherLoading ? 'Memuat kurva prakiraan BMKG...' : 'Prakiraan BMKG tidak tersedia'}
              </div>
            )}
          </div>

          {/* 3 Segmented Status Cards (exact ClimateIQ visual language) */}
          <div className="grid grid-cols-3 gap-2 pt-1">
            <button
              type="button"
              onClick={() => setClimateTab('humidity')}
              className={cn(
                'cursor-pointer rounded-2xl px-2.5 py-2 text-center transition-all',
                climateTab === 'humidity'
                  ? 'bg-[#ECF8DF] ring-1 ring-[#B8E986]'
                  : 'bg-[#F7F9F6] hover:bg-[#F0F5EE]'
              )}
            >
              <p className="text-[10px] text-[#6B7A72]">Kelembapan</p>
              <p className="mt-0.5 text-xs font-bold text-[#102C20]">
                {currentWeather ? `${Math.round(currentWeather.relativeHumidity)}%` : '-'}
              </p>
            </button>
            <div className="rounded-2xl bg-[#ECF8DF] px-2.5 py-2 text-center ring-1 ring-[#C6EC9E]">
              <p className="text-[10px] text-[#3F6325]">Risiko Jamur</p>
              <p className="mt-0.5 text-xs font-bold capitalize text-[#174C38]">
                {envRisk ? (envRisk.level === 'rendah' ? 'Optimal' : envRisk.level === 'sedang' ? 'Waspada' : 'Tinggi') : 'Siaga'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setClimateTab('temp')}
              className={cn(
                'cursor-pointer rounded-2xl px-2.5 py-2 text-center transition-all',
                climateTab === 'temp'
                  ? 'bg-[#ECF8DF] ring-1 ring-[#B8E986]'
                  : 'bg-[#F7F9F6] hover:bg-[#F0F5EE]'
              )}
            >
              <p className="text-[10px] text-[#6B7A72]">Curah Hujan</p>
              <p className="mt-0.5 text-xs font-bold text-[#102C20]">
                {currentWeather ? `${currentWeather.precipitationMm} mm` : '-'}
              </p>
            </button>
          </div>
        </div>

        {/* Card 3: Live Greenhouse CCTV Preview Card (exact Camera 1 visual language!) */}
        <Link
          to="/admin/cctv"
          className="min-w-0 overflow-hidden group flex flex-col justify-between rounded-[26px] border border-white bg-white p-5 shadow-[0_18px_42px_-20px_rgba(16,44,32,0.14)] ring-1 ring-[#E5ECE6] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_24px_50px_-18px_rgba(16,44,32,0.22)] lg:col-span-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EDF8F2] text-[#174C38]">
                <Camera className="h-4 w-4" />
              </span>
              <h3 className="font-display text-base font-bold text-[#102C20]">
                Kamera CCTV 1
              </h3>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ECF8DF] px-2.5 py-0.5 text-[11px] font-semibold text-[#174C38]">
              Feed 1080p
            </span>
          </div>

          <div className="relative my-3.5 h-36 w-full overflow-hidden rounded-2xl bg-[#10241A]">
            <img
              src="/images/tomato-greenhouse-hd.jpg"
              alt="Tampilan Kamera CCTV Greenhouse Tomat"
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-black/15" />
            {/* Subtle AI Tracking corner brackets */}
            <span className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 rounded-tl border-l-2 border-t-2 border-[#B8E986]" />
            <span className="pointer-events-none absolute right-2.5 top-2.5 h-3.5 w-3.5 rounded-tr border-r-2 border-t-2 border-[#B8E986]" />
            <span className="pointer-events-none absolute bottom-2.5 left-2.5 h-3.5 w-3.5 rounded-bl border-b-2 border-l-2 border-[#B8E986]" />
            <span className="pointer-events-none absolute bottom-2.5 right-2.5 h-3.5 w-3.5 rounded-br border-b-2 border-r-2 border-[#B8E986]" />
            <span className="absolute bottom-2.5 left-1/2 -translate-x-1/2 rounded-full bg-black/55 px-2.5 py-0.5 text-[10px] font-semibold text-white backdrop-blur-sm">
              Buka CCTV &amp; Satgas AI
            </span>
          </div>

          <div className="space-y-1.5 border-t border-[#EFF3EE] pt-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[#7A8A81]">Resolusi Feed</span>
              <span className="font-semibold tabular-nums text-[#102C20]">1920x1080</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#7A8A81]">Sektor</span>
              <span className="font-semibold text-[#102C20] truncate max-w-[160px]">
                {regionPrimary}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#7A8A81]">Otak AI ONNX</span>
              <span className="font-bold text-[#1D9A5C]">Siap Audit 6 Blok</span>
            </div>
          </div>
        </Link>
      </div>

      {/* =====================================================================
       * 4. CENTERPIECE: LIVE EMBEDDED 3D SATELLITE TERRAIN MAP
       * =================================================================== */}
      <Suspense fallback={<Skeleton className="h-[420px] w-full rounded-[26px]" />}>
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
       * 5. BOTTOM LUXURY SPLIT ROW
       *    (Kebun & Sensor Wilayah | Aktivitas Terbaru + Lime Action Banner)
       * =================================================================== */}
      <div className="grid min-w-0 gap-4 lg:grid-cols-12">
        {/* Left: Kebun & Sensor Wilayah (PlantX Device Sensors aesthetic with alive pastel icon squircles) */}
        <div className="min-w-0 overflow-hidden rounded-[26px] border border-white bg-white p-4 sm:p-5 shadow-[0_18px_42px_-20px_rgba(16,44,32,0.14)] ring-1 ring-[#E5ECE6] lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold text-[#102C20]">
                Kebun &amp; Kondisi Wilayah
              </h3>
              <p className="mt-0.5 text-xs text-[#6B7A72]">
                Pantauan kebun terdaftar &amp; telemetri mikroklimat BMKG
              </p>
            </div>
            <Link
              to="/admin/farms"
              className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#174C38] hover:underline"
            >
              <span>Lihat Semua</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-4 divide-y divide-[#F0F4EF]">
            {/* Real registered farm rows */}
            {priorityFarms.map((farm) => {
              const risk = getFarmRiskMeta(farm.riskLevel);
              const badgeCls =
                farm.riskLevel === 'kritis'
                  ? 'bg-rose-50 text-rose-700'
                  : farm.riskLevel === 'waspada'
                    ? 'bg-amber-50 text-amber-700'
                    : farm.riskLevel === 'sehat'
                      ? 'bg-[#E9F9EE] text-[#15803D]'
                      : 'bg-[#EEF6F0] text-[#174C38]';
              return (
                <Link
                  key={farm.id}
                  to="/admin/farms"
                  className="group flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1 transition-colors"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#ECF9E8] to-[#D8F2D1] text-[#177A49] shadow-xs ring-1 ring-[#C6E8BC]/60">
                      <Sprout className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 truncate text-sm font-bold text-[#102C20] group-hover:text-[#1D9A5C] transition-colors">
                        <span
                          className="h-2 w-2 rounded-full shrink-0"
                          style={{ backgroundColor: risk.color }}
                        />
                        <span className="truncate">{farm.name}</span>
                      </p>
                      <p className="mt-0.5 truncate text-[11.5px] text-[#73837A]">
                        {farm.location} · Pemilik: {farm.ownerName}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className="font-display text-sm font-bold tabular-nums text-[#102C20]">
                      {farm.totalScans} scan
                    </span>
                    <span
                      className={cn(
                        'rounded-full px-3 py-1 text-[11px] font-semibold',
                        badgeCls
                      )}
                    >
                      {risk.shortLabel}
                    </span>
                  </div>
                </Link>
              );
            })}

            {/* Live BMKG Humidity & Temperature Sensor Rows (real BMKG Open Data) */}
            <Link
              to="/weather"
              className="group flex items-center justify-between gap-3 py-3 transition-colors"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#FEF3C7] to-[#FDE68A]/70 text-[#D97706] shadow-xs ring-1 ring-amber-200/70">
                  <Droplets className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-sm font-bold text-[#102C20] group-hover:text-[#1D9A5C] transition-colors">
                    <span className="h-2 w-2 rounded-full bg-[#22C55E]" />
                    <span>Kelembapan Udara BMKG</span>
                  </p>
                  <p className="mt-0.5 truncate text-[11.5px] text-[#73837A]">
                    Stasiun {regionPrimary} · Pemantauan Risiko Spora Jamur
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <span className="font-display text-sm font-bold tabular-nums text-[#102C20]">
                  {currentWeather ? `${Math.round(currentWeather.relativeHumidity)}%` : '-'}
                </span>
                <span className="rounded-full bg-[#ECF8DF] px-3 py-1 text-[11px] font-semibold text-[#177A49]">
                  {envRisk ? (envRisk.level === 'rendah' ? 'Optimal' : envRisk.level === 'sedang' ? 'Waspada' : 'Tinggi') : 'Aktif'}
                </span>
              </div>
            </Link>

            <Link
              to="/weather"
              className="group flex items-center justify-between gap-3 py-3 last:pb-1 transition-colors"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#E0F2FE] to-[#BAE6FD]/70 text-[#0284C7] shadow-xs ring-1 ring-sky-200/70">
                  <Thermometer className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-sm font-bold text-[#102C20] group-hover:text-[#1D9A5C] transition-colors">
                    <span className="h-2 w-2 rounded-full bg-[#0EA5E9]" />
                    <span>Suhu &amp; Sirkulasi Angin</span>
                  </p>
                  <p className="mt-0.5 truncate text-[11.5px] text-[#73837A]">
                    {currentWeather ? `${currentWeather.conditionLabel} · Angin ${windMs} m/s` : 'Sinkronisasi data BMKG'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <span className="font-display text-sm font-bold tabular-nums text-[#102C20]">
                  {currentWeather ? `${Math.round(currentWeather.temperatureC)}°C` : '-'}
                </span>
                <span className="rounded-full bg-[#E8F4FA] px-3 py-1 text-[11px] font-semibold text-[#0369A1]">
                  Baik
                </span>
              </div>
            </Link>
          </div>
        </div>

        {/* Right: Recent Operational Updates + Crisp Lime Action Banner (PlantX bottom-right DNA) */}
        <div className="min-w-0 overflow-hidden flex flex-col justify-between gap-4 rounded-[26px] border border-white bg-white p-4 sm:p-5 shadow-[0_18px_42px_-20px_rgba(16,44,32,0.14)] ring-1 ring-[#E5ECE6] lg:col-span-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-bold text-[#102C20]">
                  Aktivitas Terbaru
                </h3>
                <p className="mt-0.5 text-xs text-[#6B7A72]">
                  Pemindaian AI, kurasi PPL &amp; siaran peringatan
                </p>
              </div>
              <Link
                to="/admin/curation"
                className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#174C38] hover:underline"
              >
                <span>Kurasi</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="mt-4 space-y-2.5">
              {recentUpdates.length > 0 ? (
                recentUpdates.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.id}
                      to={item.to}
                      className="group flex items-center justify-between gap-3 rounded-2xl p-2 transition-colors hover:bg-[#F7FAF6]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={cn(
                            'flex h-10 w-10 shrink-0 items-center justify-center rounded-full',
                            item.iconBg,
                            item.iconColor
                          )}
                        >
                          <Icon className="h-4.5 w-4.5" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-xs sm:text-[13px] font-bold text-[#102C20]">
                            {item.title}
                          </p>
                          <p className="truncate text-[11px] text-[#73837A]">
                            {item.subtitle}
                          </p>
                        </div>
                      </div>
                      <span
                        className={cn(
                          'inline-flex shrink-0 items-center gap-1 text-[11.5px] font-semibold',
                          item.tagClass
                        )}
                      >
                        {item.tag}
                        <ChevronRight className="h-3.5 w-3.5 text-[#9AA69F] group-hover:translate-x-0.5 transition-transform" />
                      </span>
                    </Link>
                  );
                })
              ) : (
                /* Clean actionable operational shortcuts when database has 0 activity rows */
                <>
                  <Link
                    to="/admin/cctv"
                    className="group flex items-center justify-between gap-3 rounded-2xl p-2.5 transition-colors hover:bg-[#F7FAF6]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E6F7EE] text-[#1D9A5C]">
                        <Video className="h-4.5 w-4.5" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-bold text-[#102C20]">
                          Jalankan Audit AI 6 Blok CCTV
                        </p>
                        <p className="truncate text-[11px] text-[#73837A]">
                          Deteksi dini penyakit otomatis dari kamera greenhouse
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-0.5 text-[11.5px] font-semibold text-[#177A49]">
                      Mulai
                      <ChevronRight className="h-3.5 w-3.5" />
                    </span>
                  </Link>

                  <Link
                    to="/admin/curation"
                    className="group flex items-center justify-between gap-3 rounded-2xl p-2.5 transition-colors hover:bg-[#F7FAF6]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E8F4FA] text-[#0284C7]">
                        <BarChart3 className="h-4.5 w-4.5" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-bold text-[#102C20]">
                          Ruang Kurasi Scan Petani
                        </p>
                        <p className="truncate text-[11px] text-[#73837A]">
                          Riwayat skrining daun otomatis masuk untuk verifikasi PPL
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-0.5 text-[11.5px] font-semibold text-[#0284C7]">
                      Buka
                      <ChevronRight className="h-3.5 w-3.5" />
                    </span>
                  </Link>

                  <Link
                    to="/admin/diseases"
                    className="group flex items-center justify-between gap-3 rounded-2xl p-2.5 transition-colors hover:bg-[#F7FAF6]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-50 text-amber-600">
                        <Leaf className="h-4.5 w-4.5" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-bold text-[#102C20]">
                          Katalog 6 Kelas Penyakit Tomat
                        </p>
                        <p className="truncate text-[11px] text-[#73837A]">
                          Referensi gejala visual &amp; panduan penanganan awal
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-0.5 text-[11.5px] font-semibold text-amber-700">
                      Lihat
                      <ChevronRight className="h-3.5 w-3.5" />
                    </span>
                  </Link>
                </>
              )}
            </div>
          </div>

          {/* Crisp Lime-Bordered Bottom Callout Pill (exact PlantX Signal Issue / Resolve visual signature) */}
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#C6EC9E] bg-[#F6FCEB] px-4 py-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#ECF8DF] text-[#3F7A1C] ring-1 ring-[#B8E986]">
                {activeAlertsCount > 0 ? (
                  <AlertTriangle className="h-4.5 w-4.5 text-amber-600" />
                ) : (
                  <ShieldCheck className="h-4.5 w-4.5 text-[#177A49]" />
                )}
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs sm:text-[13px] font-bold text-[#102C20]">
                  {activeAlertsCount > 0
                    ? `${activeAlertsCount} Peringatan Dini Sedang Aktif`
                    : 'Sistem Siaran Peringatan Dini Siaga'}
                </p>
                <p className="truncate text-[11px] text-[#5B6C63]">
                  {activeAlertsCount > 0
                    ? 'Pantau tindak lanjut petani di wilayah target'
                    : 'Kirim imbauan cepat ke seluruh petani wilayah'}
                </p>
              </div>
            </div>
            <Link
              to="/admin/alerts"
              className="shrink-0 rounded-full bg-[#B8E986] px-4 py-1.5 text-xs font-bold text-[#0C1C14] shadow-xs transition-colors hover:bg-[#a6de6e]"
            >
              {activeAlertsCount > 0 ? 'Pantau' : 'Kelola'}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
