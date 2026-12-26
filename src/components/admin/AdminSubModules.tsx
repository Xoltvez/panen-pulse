import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Droplets,
  Edit3,
  FileJson,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  LayoutGrid,
  List,
  Map as MapIcon,
  MapPin,
  Megaphone,
  Search,
  ShieldCheck,
  Sprout,
  Thermometer,
  Trash2,
  XCircle,
} from 'lucide-react';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { ResponsiveModal } from '@/components/ui/ResponsiveModal';
import { DISEASE_GUIDES, TREATMENT_CATEGORY_VISUALS } from '@/data/diseases';
import {
  cn,
  formatConfidencePercent,
  formatIndonesianDate,
} from '@/lib/utils';
import type { AdminDashboardBundle } from '@/services/adminService';
import {
  TOMATO_DISEASE_CLASSES,
  type AdminBroadcastAlert,
  type AdminBroadcastSeverity,
  type AdminDiagnosisReviewItem,
  type AdminFarmDirectoryItem,
  type AdminReviewStatus,
  type SupabaseRecommendation,
  type TomatoDiseaseClass,
} from '@/types/domain';
import {
  getFarmRiskMeta,
  getReviewStatusMeta,
  getSeverityMeta,
} from './adminTokens';
import {
  DiseaseBadge,
  EmptyState,
  IntelligencePanel,
} from './AdminUiPrimitives';

/* ============================================================================
 * 1. FARM MANAGEMENT MODULE (/admin/farms) — Dual View: Table + Visual Cards
 * ========================================================================== */

export function AdminFarmsSection({
  farms,
  effectiveRegion,
  onExportCsv,
}: {
  farms: AdminFarmDirectoryItem[];
  effectiveRegion: string;
  onExportCsv: (filtered: AdminFarmDirectoryItem[]) => void;
}) {
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [farmSearch, setFarmSearch] = useState('');
  const [farmRiskFilter, setFarmRiskFilter] = useState<
    'all' | AdminFarmDirectoryItem['riskLevel']
  >('all');
  const [selectedFarm, setSelectedFarm] =
    useState<AdminFarmDirectoryItem | null>(null);
  const [focusedCardId, setFocusedCardId] = useState<string | null>(
    () => farms[0]?.id ?? null
  );

  const summary = useMemo(
    () => ({
      total: farms.length,
      kritis: farms.filter((f) => f.riskLevel === 'kritis').length,
      waspada: farms.filter((f) => f.riskLevel === 'waspada').length,
      sehat: farms.filter((f) => f.riskLevel === 'sehat').length,
      belum: farms.filter((f) => f.riskLevel === 'belum_dipindai').length,
    }),
    [farms]
  );

  const filteredFarms = useMemo(() => {
    const q = farmSearch.trim().toLowerCase();
    return farms.filter((farm) => {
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
  }, [farms, farmSearch, farmRiskFilter]);

  const activeShowcaseFarm = useMemo(
    () =>
      filteredFarms.find((f) => f.id === focusedCardId) ??
      filteredFarms[0] ??
      null,
    [filteredFarms, focusedCardId]
  );

  return (
    <div className="space-y-3 lg:space-y-0 lg:flex lg:flex-1 lg:min-h-0 lg:flex-col lg:gap-3">
      {/* Compact Sculpted Summary Filter Tiles — fits cleanly in one desktop screen */}
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4 shrink-0">
        {(
          [
            {
              id: 'all',
              label: 'Total Kebun',
              value: summary.total,
              sub: `${summary.belum} belum dipindai`,
              orb: 'from-[#34D399] to-[#174C38]',
            },
            {
              id: 'kritis',
              label: 'Prioritas Kritis',
              value: summary.kritis,
              sub: 'Perlu inspeksi segera',
              orb: 'from-[#FB7185] to-[#BE123C]',
            },
            {
              id: 'waspada',
              label: 'Status Waspada',
              value: summary.waspada,
              sub: 'Pantau gejala / lembap',
              orb: 'from-[#FBBF24] to-[#B45309]',
            },
            {
              id: 'sehat',
              label: 'Kondisi Sehat',
              value: summary.sehat,
              sub: 'Bebas temuan gejala',
              orb: 'from-[#4ADE80] to-[#15803D]',
            },
          ] as const
        ).map((tile) => {
          const active = farmRiskFilter === tile.id;
          return (
            <button
              key={tile.id}
              type="button"
              onClick={() => setFarmRiskFilter(tile.id)}
              className={cn(
                'flex items-center gap-3 rounded-[18px] border bg-white px-3.5 py-2.5 text-left transition-all duration-200 hover:-translate-y-0.5 cursor-pointer',
                active
                  ? 'border-[#174C38] ring-2 ring-[#174C38]/15 shadow-[0_10px_24px_-12px_rgba(23,76,56,0.28)]'
                  : 'border-white/90 shadow-[0_8px_22px_-14px_rgba(16,44,32,0.16)] ring-1 ring-[#E4ECE6] hover:ring-[#174C38]/35'
              )}
            >
              <span
                className={cn(
                  'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-sm',
                  tile.orb
                )}
              >
                <Sprout className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[11.5px] font-semibold text-[#55665D] truncate">
                    {tile.label}
                  </span>
                  <span className="font-display text-lg font-bold tabular-nums text-[#102C20]">
                    {tile.value}
                  </span>
                </div>
                <p className="text-[10.5px] text-[#7D8C84] truncate">
                  {tile.sub}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Compact Toolbar: Filter Pills + Search + Table/Card View Switcher + Export */}
      <Card className="p-2.5 sm:px-3.5 sm:py-2.5 shrink-0 rounded-[18px] border-white/95 shadow-[0_10px_24px_-16px_rgba(16,44,32,0.14)]">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: `Semua (${summary.total})` },
                { id: 'kritis', label: `Kritis (${summary.kritis})` },
                { id: 'waspada', label: `Waspada (${summary.waspada})` },
                { id: 'sehat', label: `Sehat (${summary.sehat})` },
                { id: 'belum_dipindai', label: `Belum Scan (${summary.belum})` },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setFarmRiskFilter(item.id)}
                className={cn(
                  'rounded-full px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
                  farmRiskFilter === item.id
                    ? 'bg-[#174C38] text-white'
                    : 'bg-[#F4F7F4] text-[#5E6D64] hover:bg-[#EAF1EC] hover:text-[#18231E]'
                )}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7D8C84]" />
              <input
                type="search"
                value={farmSearch}
                onChange={(e) => setFarmSearch(e.target.value)}
                placeholder="Cari kebun, pemilik, desa..."
                className="h-9 w-full rounded-full border border-[#DCE5DA] bg-[#F8FAF8] pl-9 pr-3 text-xs text-[#18231E] focus:border-[#174C38] focus:bg-white focus:outline-none"
              />
            </div>

            <div
              className="inline-flex rounded-full border border-[#DCE5DA] bg-[#F5F7F4] p-0.5"
              role="group"
              aria-label="Mode tampilan direktori kebun"
            >
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={cn(
                  'inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition-colors cursor-pointer',
                  viewMode === 'table'
                    ? 'bg-white text-[#174C38] shadow-xs'
                    : 'text-[#66766D] hover:text-[#18231E]'
                )}
              >
                <List className="h-3.5 w-3.5" />
                <span>Tabel</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={cn(
                  'inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition-colors cursor-pointer',
                  viewMode === 'cards'
                    ? 'bg-white text-[#174C38] shadow-xs'
                    : 'text-[#66766D] hover:text-[#18231E]'
                )}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                <span>Kartu</span>
              </button>
            </div>

            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-9 rounded-full bg-white px-3.5"
              leftIcon={<Download className="h-3.5 w-3.5" />}
              onClick={() => onExportCsv(filteredFarms)}
            >
              CSV
            </Button>
          </div>
        </div>
      </Card>

      {filteredFarms.length === 0 ? (
        <EmptyState
          icon={Sprout}
          title="Tidak Ada Kebun Sesuai Filter"
          description={`Ubah kata kunci pencarian atau pilih filter status lainnya untuk melihat seluruh kebun di wilayah ${effectiveRegion}.`}
          action={
            farmRiskFilter !== 'all' || farmSearch ? (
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
            ) : undefined
          }
        />
      ) : viewMode === 'table' ? (
        <Card
          padded={false}
          className="overflow-hidden lg:flex-1 lg:min-h-0 lg:flex lg:flex-col rounded-[22px]"
        >
          <div className="overflow-auto flex-1">
            <table className="w-full min-w-[740px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E5ECE6] bg-[#F7FAF7] text-[11px] font-semibold text-[#5E6D64]">
                  <th className="px-4 py-3">Kebun &amp; Lokasi</th>
                  <th className="px-4 py-3">Pemilik</th>
                  <th className="px-4 py-3">Status Risiko</th>
                  <th className="px-4 py-3 text-right">Scan (Sehat/Gejala)</th>
                  <th className="px-4 py-3">Gejala Dominan</th>
                  <th className="px-4 py-3">Cuaca Terakhir</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECF1EC]">
                {filteredFarms.map((farm) => {
                  const risk = getFarmRiskMeta(farm.riskLevel);
                  return (
                    <tr
                      key={farm.id}
                      className="transition-colors hover:bg-[#F7FAF8]"
                    >
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-[#18231E]">
                          {farm.name}
                        </p>
                        <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-[#66766D]">
                          <MapPin className="h-3 w-3 text-[#229B69]" />
                          {farm.location}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 font-medium text-[#18231E]">
                        {farm.ownerName}
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge tone={risk.tone}>{risk.shortLabel}</Badge>
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums">
                        <span className="font-bold text-[#18231E]">
                          {farm.totalScans}
                        </span>{' '}
                        <span className="text-[11px] text-[#66766D]">
                          ({farm.healthyScans}/{farm.diseasedScans})
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        {farm.dominantDisease ? (
                          <DiseaseBadge diseaseClass={farm.dominantDisease} />
                        ) : (
                          <span className="text-[11px] text-[#7D8C84]">
                            Tidak ada gejala
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 tabular-nums text-[#5E6D64]">
                        {farm.latestTemperatureC !== null &&
                        farm.latestHumidity !== null
                          ? `${farm.latestTemperatureC.toFixed(1)}°C · ${Math.round(farm.latestHumidity)}%`
                          : '-'}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedFarm(farm)}
                          className="rounded-full border border-[#DCE5DA] bg-white px-3 py-1 text-[11px] font-semibold text-[#174C38] hover:bg-[#174C38] hover:text-white transition-colors cursor-pointer"
                        >
                          Detail
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <div className="grid min-w-0 gap-3.5 lg:grid-cols-12 lg:flex-1 lg:min-h-0 lg:items-stretch">
          {/* Left Column: Interactive Farm Directory List (internal scroll only, zero page scroll) */}
          <Card className="min-w-0 overflow-hidden lg:col-span-5 p-3.5 flex flex-col min-h-0 rounded-[22px] border-white/95 bg-white shadow-[0_14px_34px_-16px_rgba(16,44,32,0.14)]">
            <div className="flex items-center justify-between gap-2 px-1 pb-2 shrink-0">
              <p className="font-display text-sm font-bold text-[#102C20] truncate">
                Daftar Kebun ({filteredFarms.length})
              </p>
              <span className="hidden sm:inline text-[11px] text-[#75857C] shrink-0">
                Pilih untuk lihat profil
              </span>
            </div>

            <div className="space-y-2 flex-1 min-h-0 overflow-y-auto pr-0.5">
              {filteredFarms.map((farm) => {
                const risk = getFarmRiskMeta(farm.riskLevel);
                const isSelected = activeShowcaseFarm?.id === farm.id;
                return (
                  <button
                    key={farm.id}
                    type="button"
                    onClick={() => setFocusedCardId(farm.id)}
                    className={cn(
                      'w-full flex items-center justify-between gap-3 rounded-2xl border p-3 text-left transition-all duration-200 cursor-pointer',
                      isSelected
                        ? 'border-[#174C38]/40 bg-gradient-to-r from-[#EEF7F2] to-[#F7FBF8] shadow-[0_10px_24px_-14px_rgba(23,76,56,0.3)]'
                        : 'border-[#E6ECE7] bg-[#FBFDFB] hover:border-[#174C38]/25 hover:bg-white'
                    )}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white shadow-sm"
                        style={{
                          background:
                            farm.riskLevel === 'kritis'
                              ? 'linear-gradient(135deg,#F87171,#DC2626)'
                              : farm.riskLevel === 'waspada'
                                ? 'linear-gradient(135deg,#FBBF24,#D97706)'
                                : 'linear-gradient(135deg,#34D399,#174C38)',
                        }}
                      >
                        <Sprout className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-display text-[13.5px] font-bold text-[#102C20]">
                          {farm.name}
                        </p>
                        <p className="truncate text-[11px] text-[#66766D]">
                          {farm.location} · {farm.ownerName}
                        </p>
                      </div>
                    </div>
                    <Badge tone={risk.tone} className="shrink-0">
                      {risk.shortLabel}
                    </Badge>
                  </button>
                );
              })}
            </div>
          </Card>

          {/* Right Column: Fixed-Viewport Expanded Farm Profile Showcase Card (fits 100% cleanly on desktop) */}
          {activeShowcaseFarm && (() => {
            const farm = activeShowcaseFarm;
            const risk = getFarmRiskMeta(farm.riskLevel);
            const healthyPct =
              farm.totalScans > 0
                ? Math.round((farm.healthyScans / farm.totalScans) * 100)
                : null;
            return (
              <Card
                padded={false}
                className="min-w-0 lg:col-span-7 overflow-hidden rounded-[22px] border-white/95 bg-white shadow-[0_18px_42px_-18px_rgba(16,44,32,0.16)] flex flex-col min-h-0"
              >
                <div className="grid min-w-0 sm:grid-cols-12 flex-1 min-h-0">
                  {/* Greenhouse Photo Visual */}
                  <div className="relative h-44 sm:h-full sm:col-span-5 bg-[#102C20] min-w-0">
                    <img
                      src="/images/greenhouse-card.webp"
                      alt={farm.name}
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0A1F17]/75 via-transparent to-transparent" />
                    <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 text-white">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-black/45 px-2.5 py-1 text-[10.5px] font-semibold backdrop-blur-md">
                        <MapPin className="h-3 w-3 text-[#B8E986]" />
                        {farm.location.split(',')[0]}
                      </span>
                      {farm.latestTemperatureC !== null && (
                        <span className="rounded-full bg-black/45 px-2.5 py-1 text-[10.5px] font-semibold backdrop-blur-md tabular-nums">
                          {farm.latestTemperatureC.toFixed(1)}°C
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Farm Executive Info */}
                  <div className="min-w-0 sm:col-span-7 p-4 sm:p-5 flex flex-col justify-between gap-3 min-h-0 overflow-y-auto">
                    <div className="min-w-0 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <h3 className="font-display text-base sm:text-lg font-bold tracking-tight text-[#102C20] leading-snug break-words">
                            {farm.name}
                          </h3>
                          <p className="mt-0.5 text-xs text-[#66766D] truncate">
                            {farm.location}
                          </p>
                        </div>
                        <Badge tone={risk.tone} className="shrink-0">
                          {risk.shortLabel}
                        </Badge>
                      </div>

                      <div className="divide-y divide-[#EDF2ED] rounded-2xl border border-[#E7EEE8] bg-[#F8FAF8] px-3 py-0.5 text-xs">
                        <div className="flex items-center justify-between gap-2 py-2">
                          <span className="text-[#66766D] shrink-0">Pemilik</span>
                          <span className="font-semibold text-[#102C20] truncate text-right">
                            {farm.ownerName}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 py-2">
                          <span className="text-[#66766D] shrink-0">Pemindaian</span>
                          <span className="font-semibold tabular-nums text-[#102C20] text-right">
                            {farm.totalScans} scan ({farm.healthyScans} sehat ·{' '}
                            {farm.diseasedScans} gejala)
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 py-2">
                          <span className="text-[#66766D] shrink-0">Gejala</span>
                          <span className="font-semibold text-[#102C20] truncate text-right">
                            {farm.dominantDisease
                              ? DISEASE_GUIDES[farm.dominantDisease]
                                  .indonesianName
                              : 'Tidak ada temuan'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 py-2">
                          <span className="text-[#66766D] shrink-0">Cuaca</span>
                          <span className="inline-flex items-center gap-1 font-semibold text-[#102C20] text-right">
                            {farm.latestTemperatureC !== null &&
                            farm.latestHumidity !== null ? (
                              <>
                                <Thermometer className="h-3.5 w-3.5 text-[#174C38]" />
                                {farm.latestTemperatureC.toFixed(1)}°C
                                <Droplets className="h-3.5 w-3.5 text-[#229B69]" />
                                {Math.round(farm.latestHumidity)}%
                              </>
                            ) : (
                              'Belum tercatat'
                            )}
                          </span>
                        </div>
                      </div>

                      <div>
                        <div className="mb-1 flex items-center justify-between text-[11px]">
                          <span className="font-semibold text-[#5E6D64]">
                            Rasio Kesehatan Daun
                          </span>
                          <span className="font-bold tabular-nums text-[#174C38]">
                            {healthyPct !== null ? `${healthyPct}%` : 'Belum dipindai'}
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E5ECE6]">
                          <div
                            className={cn(
                              'h-full rounded-full transition-all duration-500',
                              risk.barClass
                            )}
                            style={{ width: `${healthyPct ?? 0}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1 shrink-0">
                      <Button
                        type="button"
                        size="sm"
                        className="rounded-full px-4 shadow-[0_10px_24px_-8px_rgba(23,76,56,0.45)]"
                        onClick={() => setSelectedFarm(farm)}
                      >
                        Lihat Detail Lengkap
                      </Button>
                      <Link to="/admin/map">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="rounded-full bg-white px-3.5"
                          leftIcon={<MapIcon className="h-3.5 w-3.5 text-[#174C38]" />}
                        >
                          Fokus Peta Satelit 3D
                        </Button>
                      </Link>
                    </div>
                  </div>
                </div>
              </Card>
            );
          })()}
        </div>
      )}

      {/* Farm Profile Detail Modal */}
      <ResponsiveModal
        open={Boolean(selectedFarm)}
        onClose={() => setSelectedFarm(null)}
        title={selectedFarm?.name ?? 'Profil Kebun'}
        subtitle={
          selectedFarm
            ? `${selectedFarm.location} · Pemilik: ${selectedFarm.ownerName}`
            : undefined
        }
      >
        {selectedFarm && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Badge tone={getFarmRiskMeta(selectedFarm.riskLevel).tone}>
                {getFarmRiskMeta(selectedFarm.riskLevel).label}
              </Badge>
              {selectedFarm.dominantDisease && (
                <DiseaseBadge diseaseClass={selectedFarm.dominantDisease} />
              )}
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="rounded-2xl bg-[#F6F8F5] p-3">
                <p className="text-[11px] text-[#66766D]">Total Scan</p>
                <p className="mt-0.5 font-display text-xl font-bold tabular-nums text-[#18231E]">
                  {selectedFarm.totalScans}
                </p>
              </div>
              <div className="rounded-2xl bg-[#EAF7F1] p-3">
                <p className="text-[11px] text-[#174C38]">Sehat</p>
                <p className="mt-0.5 font-display text-xl font-bold tabular-nums text-[#174C38]">
                  {selectedFarm.healthyScans}
                </p>
              </div>
              <div className="rounded-2xl bg-[#FEF7EA] p-3">
                <p className="text-[11px] text-[#925B0E]">Bergejala</p>
                <p className="mt-0.5 font-display text-xl font-bold tabular-nums text-[#925B0E]">
                  {selectedFarm.diseasedScans}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-[#E5ECE6] bg-[#F8FAF8] p-3.5 space-y-1.5 text-xs text-[#5E6D64]">
              <p>
                Cuaca terakhir:{' '}
                <strong className="text-[#18231E]">
                  {selectedFarm.latestTemperatureC !== null &&
                  selectedFarm.latestHumidity !== null
                    ? `${selectedFarm.latestTemperatureC.toFixed(1)}°C · RH ${Math.round(selectedFarm.latestHumidity)}%`
                    : 'Belum ada log cuaca tercatat'}
                </strong>
              </p>
              {selectedFarm.notes && (
                <p>
                  Catatan kebun:{' '}
                  <span className="text-[#18231E]">{selectedFarm.notes}</span>
                </p>
              )}
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              <Link to="/admin/map" onClick={() => setSelectedFarm(null)}>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  leftIcon={<MapIcon className="h-3.5 w-3.5" />}
                >
                  Fokus di Peta 3D
                </Button>
              </Link>
              <Link to="/admin/alerts" onClick={() => setSelectedFarm(null)}>
                <Button
                  type="button"
                  size="sm"
                  leftIcon={<Megaphone className="h-3.5 w-3.5" />}
                >
                  Kirim Peringatan Dini
                </Button>
              </Link>
            </div>
          </div>
        )}
      </ResponsiveModal>
    </div>
  );
}

/* ============================================================================
 * 2. AI VERIFICATION WORKSPACE (/admin/curation) — Split Queue + Inspector
 * ========================================================================== */

export function AdminCurationSection({
  reviews,
  savingReviewId,
  onQuickApprove,
  onSubmitReview,
}: {
  reviews: AdminDiagnosisReviewItem[];
  savingReviewId: string | null;
  onQuickApprove: (item: AdminDiagnosisReviewItem) => Promise<void>;
  onSubmitReview: (payload: {
    item: AdminDiagnosisReviewItem;
    status: AdminReviewStatus;
    verifiedClass: TomatoDiseaseClass;
    notes: string;
  }) => Promise<void>;
}) {
  const [reviewFilter, setReviewFilter] = useState<'all' | AdminReviewStatus>(
    'all'
  );
  const [onlyUncertain, setOnlyUncertain] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(
    () => reviews[0]?.diagnosisId ?? null
  );
  const [formStatus, setFormStatus] = useState<AdminReviewStatus>('approved');
  const [formClass, setFormClass] = useState<TomatoDiseaseClass>('Healthy');
  const [formNotes, setFormNotes] = useState('');

  const filteredReviews = useMemo(
    () =>
      reviews.filter((item) => {
        if (reviewFilter !== 'all' && item.reviewStatus !== reviewFilter) {
          return false;
        }
        if (onlyUncertain && !item.isUncertain) return false;
        return true;
      }),
    [reviews, reviewFilter, onlyUncertain]
  );

  const activeItem = useMemo(
    () =>
      filteredReviews.find((r) => r.diagnosisId === selectedId) ??
      filteredReviews[0] ??
      null,
    [filteredReviews, selectedId]
  );

  const selectItemForReview = (item: AdminDiagnosisReviewItem) => {
    setSelectedId(item.diagnosisId);
    setFormStatus(item.reviewStatus === 'pending' ? 'approved' : item.reviewStatus);
    setFormClass(item.verifiedClass ?? item.predictedClass);
    setFormNotes(item.reviewerNotes ?? '');
  };

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: `Semua (${reviews.length})` },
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
                  'rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
                  reviewFilter === item.id
                    ? 'bg-[#174C38] text-white'
                    : 'bg-[#F4F7F4] text-[#5E6D64] hover:text-[#18231E]'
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
        <EmptyState
          icon={ClipboardCheck}
          title={
            reviews.length === 0
              ? 'Belum Ada Sampel Scan untuk Dikurasi'
              : 'Tidak Ada Sampel Sesuai Filter'
          }
          description={
            reviews.length === 0
              ? 'Antrean ini hanya menampilkan hasil inferensi AI nyata dari akun petani. Begitu petani menyimpan pemindaian daun, sampel otomatis masuk ke ruang kurasi ini.'
              : 'Ubah filter status atau matikan filter keyakinan rendah untuk melihat seluruh antrean.'
          }
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-12">
          {/* Left Column: Scan Verification Queue */}
          <div className="lg:col-span-5 space-y-2.5">
            {filteredReviews.map((item) => {
              const isSelected = activeItem?.diagnosisId === item.diagnosisId;
              const statusMeta = getReviewStatusMeta(item.reviewStatus);
              const guide = DISEASE_GUIDES[item.predictedClass];
              return (
                <button
                  key={item.diagnosisId}
                  type="button"
                  onClick={() => selectItemForReview(item)}
                  className={cn(
                    'w-full rounded-[20px] border bg-white p-3.5 text-left transition-all cursor-pointer',
                    isSelected
                      ? 'border-[#174C38] ring-2 ring-[#174C38]/15 shadow-sm'
                      : 'border-[#DCE5DA] hover:border-[#174C38]/35'
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-[#18231E]">
                        {guide.indonesianName}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-[#66766D]">
                        {item.farmerName}
                        {item.farmName ? ` · ${item.farmName}` : ''}
                      </p>
                    </div>
                    <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold tabular-nums text-[#174C38]">
                      Skor AI: {formatConfidencePercent(item.confidence)}
                      {item.isUncertain ? ' · Ragu' : ''}
                    </span>
                    <span className="text-[#7D8C84]">
                      {formatIndonesianDate(item.createdAt)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Column: Detailed CV QA Inspection Workspace */}
          {activeItem && (
            <Card className="lg:col-span-7 p-5 sm:p-6 space-y-4 h-fit">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E5ECE6] pb-3.5">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <DiseaseBadge diseaseClass={activeItem.predictedClass} />
                    <Badge
                      tone={getReviewStatusMeta(activeItem.reviewStatus).tone}
                    >
                      {getReviewStatusMeta(activeItem.reviewStatus).label}
                    </Badge>
                  </div>
                  <h3 className="mt-2 font-display text-base font-bold text-[#18231E]">
                    {DISEASE_GUIDES[activeItem.predictedClass].indonesianName}
                  </h3>
                  <p className="text-xs text-[#66766D]">
                    Petani: <strong>{activeItem.farmerName}</strong>
                    {activeItem.farmName
                      ? ` · Kebun: ${activeItem.farmName}`
                      : ''}{' '}
                    · {formatIndonesianDate(activeItem.createdAt)}
                  </p>
                </div>

                {activeItem.reviewStatus === 'pending' && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    isLoading={savingReviewId === activeItem.diagnosisId}
                    leftIcon={
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#174C38]" />
                    }
                    onClick={() => void onQuickApprove(activeItem)}
                  >
                    Setujui Cepat
                  </Button>
                )}
              </div>

              {activeItem.reviewStatus === 'pending' && (
                <Alert tone="info" title="Menunggu Verifikasi Petugas PPL">
                  Label di bawah merupakan prediksi skrining awal model{' '}
                  <code>{activeItem.modelVersion}</code> dan belum berstatus
                  diagnosis terkonfirmasi hingga disetujui atau dikoreksi oleh
                  kurator.
                </Alert>
              )}

              {/* Leaf Preview & Confidence Visualization */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col items-center justify-center rounded-2xl border border-[#DCE5DA] bg-[#F7FAF7] p-4 min-h-[160px] text-center">
                  <ImageIcon className="h-8 w-8 text-[#8B9690]" />
                  <p className="mt-2 text-xs font-semibold text-[#18231E]">
                    Sampel Inferensi Perangkat Petani
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#66766D]">
                    Inferensi berjalan lokal ({activeItem.backend?.toUpperCase() ?? 'ONNX'}).
                    Metadata prediksi tersimpan aman untuk audit kurator.
                  </p>
                </div>

                <div className="rounded-2xl border border-[#E5ECE6] bg-[#F8FAF8] p-4 space-y-3">
                  <div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#5E6D64]">
                        Keyakinan Model AI
                      </span>
                      <span className="font-display font-bold tabular-nums text-[#18231E]">
                        {formatConfidencePercent(activeItem.confidence)}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#E3EAE4]">
                      <div
                        className={cn(
                          'h-full rounded-full',
                          activeItem.isUncertain
                            ? 'bg-[#E6A23C]'
                            : 'bg-[#229B69]'
                        )}
                        style={{
                          width: `${Math.round(activeItem.confidence * 100)}%`,
                        }}
                      />
                    </div>
                  </div>

                  <div className="text-[11.5px] leading-relaxed text-[#5E6D64]">
                    <p className="font-semibold text-[#18231E]">
                      Ciri Gejala Referensi:
                    </p>
                    <p className="mt-0.5">
                      {DISEASE_GUIDES[activeItem.predictedClass]
                        .visualSymptoms[0] ??
                        DISEASE_GUIDES[activeItem.predictedClass]
                          .shortDescription}
                    </p>
                  </div>
                </div>
              </div>

              {/* Curator Verification Controls */}
              <div className="space-y-3 border-t border-[#E5ECE6] pt-4">
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'approved', label: 'Setujui', icon: CheckCircle2 },
                      { id: 'corrected', label: 'Koreksi', icon: Edit3 },
                      { id: 'rejected', label: 'Tolak', icon: XCircle },
                    ] as const
                  ).map((opt) => {
                    const Icon = opt.icon;
                    const selected = formStatus === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setFormStatus(opt.id)}
                        className={cn(
                          'flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer',
                          selected
                            ? 'border-[#174C38] bg-[#174C38] text-white'
                            : 'border-[#DCE5DA] bg-white text-[#4E5E55]'
                        )}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>

                {formStatus !== 'rejected' && (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#18231E]">
                      Label Kelas Terverifikasi
                    </label>
                    <select
                      value={formClass}
                      onChange={(e) =>
                        setFormClass(e.target.value as TomatoDiseaseClass)
                      }
                      className="w-full rounded-xl border border-[#DCE5DA] bg-white px-3 py-2 text-xs text-[#18231E] focus:border-[#174C38] focus:outline-none"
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
                  <label className="mb-1 block text-xs font-semibold text-[#18231E]">
                    Catatan Kurator / PPL
                  </label>
                  <textarea
                    rows={2}
                    value={formNotes}
                    onChange={(e) => setFormNotes(e.target.value)}
                    placeholder="Tambahkan catatan verifikasi lapangan atau alasan koreksi label..."
                    className="w-full rounded-xl border border-[#DCE5DA] bg-white px-3 py-2 text-xs text-[#18231E] focus:border-[#174C38] focus:outline-none"
                  />
                </div>

                <div className="flex justify-end">
                  <Button
                    type="button"
                    size="sm"
                    isLoading={savingReviewId === activeItem.diagnosisId}
                    onClick={() =>
                      void onSubmitReview({
                        item: activeItem,
                        status: formStatus,
                        verifiedClass: formClass,
                        notes: formNotes,
                      })
                    }
                  >
                    Simpan Keputusan Kurasi
                  </Button>
                </div>
              </div>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * 3. EARLY WARNING INTELLIGENCE (/admin/alerts) — With Confirm Dialog
 * ========================================================================== */

export function AdminAlertsSection({
  broadcasts,
  effectiveRegion,
  isRegionLocked,
  savingAlert,
  busyAlertId,
  onCreate,
  onToggle,
  onDelete,
}: {
  broadcasts: AdminBroadcastAlert[];
  effectiveRegion: string;
  isRegionLocked: boolean;
  savingAlert: boolean;
  busyAlertId: string | null;
  onCreate: (payload: {
    title: string;
    targetRegion: string;
    severity: AdminBroadcastSeverity;
    message: string;
  }) => Promise<boolean>;
  onToggle: (id: string, nextActive: boolean) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  const [title, setTitle] = useState('');
  const [region, setRegion] = useState(effectiveRegion);
  const [severity, setSeverity] = useState<AdminBroadcastSeverity>('warning');
  const [message, setMessage] = useState('');
  const [confirmDelete, setConfirmDelete] =
    useState<AdminBroadcastAlert | null>(null);

  const activeCount = broadcasts.filter((b) => b.isActive).length;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const ok = await onCreate({
      title,
      targetRegion: isRegionLocked ? effectiveRegion : region,
      severity,
      message,
    });
    if (ok) {
      setTitle('');
      setMessage('');
      setSeverity('warning');
    }
  };

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <IntelligencePanel
        title="Terbitkan Peringatan Dini"
        description="Peringatan aktif langsung tayang secara real-time di Dashboard Petani sesuai wilayah."
        icon={Megaphone}
        iconTone="forest"
        className="lg:col-span-5 h-fit"
      >
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
          <Input
            label="Judul Peringatan"
            placeholder="Mis. Waspada Hawar Daun saat Kelembapan Tinggi"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <Input
            label="Wilayah Target"
            value={isRegionLocked ? effectiveRegion : region}
            disabled={isRegionLocked}
            onChange={(e) => setRegion(e.target.value)}
          />
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#18231E]">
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
                  onClick={() => setSeverity(opt.id)}
                  className={cn(
                    'rounded-xl border py-2 text-xs font-semibold transition-colors cursor-pointer',
                    severity === opt.id
                      ? 'border-[#174C38] bg-[#174C38] text-white'
                      : 'border-[#DCE5DA] bg-white text-[#4E5E55]'
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#18231E]">
              Anjuran Tindakan Lapangan (PPL)
            </label>
            <textarea
              rows={4}
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Tuliskan anjuran inspeksi daun pagi hari, sanitasi daun terinfeksi, atau antisipasi hujan beruntun..."
              className="w-full rounded-xl border border-[#DCE5DA] bg-white px-3 py-2 text-xs text-[#18231E] focus:border-[#174C38] focus:outline-none"
            />
          </div>
          <Button type="submit" className="w-full" isLoading={savingAlert}>
            Terbitkan ke Dashboard Petani
          </Button>
        </form>
      </IntelligencePanel>

      <div className="space-y-3 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-sm font-bold text-[#18231E]">
              Riwayat &amp; Peringatan Aktif
            </h2>
            <Badge tone={activeCount > 0 ? 'danger' : 'neutral'}>
              {activeCount} Aktif
            </Badge>
          </div>
          <span className="text-[11px] text-[#66766D]">
            Total {broadcasts.length} catatan peringatan
          </span>
        </div>

        {broadcasts.length === 0 ? (
          <EmptyState
            icon={Megaphone}
            title="Belum Ada Peringatan Dini Diterbitkan"
            description="Gunakan formulir di samping untuk mengirimkan peringatan dini wabah atau cuaca ekstrem ke petani di wilayah kerja Anda."
          />
        ) : (
          broadcasts.map((alert) => {
            const sevMeta = getSeverityMeta(alert.severity);
            const isBusy = busyAlertId === alert.id;
            return (
              <Card
                key={alert.id}
                className={cn(
                  'p-4 space-y-2.5 border-l-4',
                  sevMeta.accentBorder
                )}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-sm font-bold text-[#18231E]">
                        {alert.title}
                      </h3>
                      <Badge tone={sevMeta.tone}>{sevMeta.label}</Badge>
                      <Badge tone={alert.isActive ? 'healthy' : 'neutral'}>
                        {alert.isActive ? 'Aktif' : 'Nonaktif'}
                      </Badge>
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#66766D]">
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
                      onClick={() => void onToggle(alert.id, !alert.isActive)}
                    >
                      {alert.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="danger"
                      isLoading={isBusy}
                      aria-label="Hapus peringatan"
                      onClick={() => setConfirmDelete(alert)}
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

      {/* Confirmation Modal Before Deleting Warning */}
      <ResponsiveModal
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title="Hapus Peringatan Dini?"
        subtitle={
          confirmDelete
            ? `Peringatan "${confirmDelete.title}" akan dihapus permanen dan tidak lagi tampil di Dashboard Petani.`
            : undefined
        }
      >
        <div className="flex justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setConfirmDelete(null)}
          >
            Batal
          </Button>
          <Button
            type="button"
            variant="danger"
            onClick={() => {
              if (!confirmDelete) return;
              const id = confirmDelete.id;
              setConfirmDelete(null);
              void onDelete(id);
            }}
          >
            Ya, Hapus Peringatan
          </Button>
        </div>
      </ResponsiveModal>
    </div>
  );
}

/* ============================================================================
 * 4. DISEASE KNOWLEDGE CENTER (/admin/diseases) — Scientific Editorial Grid
 * ========================================================================== */

export function AdminDiseasesSection({
  recommendations,
  diseaseDistribution,
  onEdit,
}: {
  recommendations: SupabaseRecommendation[];
  diseaseDistribution: AdminDashboardBundle['overview']['diseaseDistribution'];
  onEdit: (rec: SupabaseRecommendation) => void;
}) {
  const countMap = useMemo(() => {
    const map: Partial<Record<TomatoDiseaseClass, number>> = {};
    for (const item of diseaseDistribution) {
      map[item.diseaseClass] = item.count;
    }
    return map;
  }, [diseaseDistribution]);

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {recommendations.map((rec) => {
        const guide = DISEASE_GUIDES[rec.diseaseClass];
        const firstTreatment = guide.recommendedTreatments[0];
        const treatmentVisual = firstTreatment
          ? TREATMENT_CATEGORY_VISUALS[firstTreatment.category]
          : null;
        const scanCount = countMap[rec.diseaseClass] ?? 0;

        return (
          <Card
            key={rec.diseaseClass}
            className="flex flex-col justify-between p-5 gap-4"
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <DiseaseBadge diseaseClass={rec.diseaseClass} />
                    <span className="rounded-full bg-[#F4F7F4] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#5E6D64] tabular-nums">
                      {scanCount} scan wilayah
                    </span>
                  </div>
                  <h3 className="font-display text-base font-bold text-[#18231E]">
                    {rec.title}
                  </h3>
                  <p className="text-[11px] italic text-[#7D8C84]">
                    {guide.scientificName}
                  </p>
                </div>

                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="rounded-full bg-white"
                  leftIcon={<Edit3 className="h-3.5 w-3.5" />}
                  onClick={() => onEdit(rec)}
                >
                  Edit
                </Button>
              </div>

              <p className="text-xs leading-relaxed text-[#4E5E55]">
                {rec.summary}
              </p>

              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="rounded-xl border border-[#E6ECE7] bg-[#F8FAF8] px-3 py-2">
                  <span className="font-bold text-[#18231E]">
                    {rec.preventionSteps.length} langkah
                  </span>
                  <p className="text-[#66766D]">Pencegahan</p>
                </div>
                <div className="rounded-xl border border-[#E6ECE7] bg-[#F8FAF8] px-3 py-2">
                  <span className="font-bold text-[#18231E]">
                    {rec.managementSteps.length} langkah
                  </span>
                  <p className="text-[#66766D]">Penanganan Awal</p>
                </div>
              </div>

              {treatmentVisual && firstTreatment && (
                <div className="flex items-center gap-3 rounded-2xl border border-[#E4ECE5] bg-[#F7FAF7] p-2.5">
                  <img
                    src={firstTreatment.imageUrl ?? treatmentVisual.imageUrl}
                    alt={`${firstTreatment.category} - ${treatmentVisual.packagingType}`}
                    className="h-12 w-12 shrink-0 rounded-xl object-cover border border-[#DCE5DA]"
                    loading="lazy"
                  />
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#174C38]">
                      Referensi Bahan Aktif Utama
                    </p>
                    <p className="truncate text-xs font-bold text-[#18231E]">
                      {firstTreatment.activeIngredient}
                    </p>
                    <p className="truncate text-[10.5px] text-[#66766D]">
                      {firstTreatment.category}
                      {firstTreatment.fracCode
                        ? ` · ${firstTreatment.fracCode}`
                        : ''}
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-[#E6ECE7] pt-2.5 text-[11px] text-[#66766D]">
              <span className="inline-flex items-center gap-1 truncate">
                <BookOpen className="h-3 w-3 shrink-0 text-[#174C38]" />
                <span className="truncate">
                  Sumber: <strong className="text-[#18231E]">{rec.referenceSource}</strong>
                </span>
              </span>
              <span className="shrink-0 text-[10px] font-semibold text-[#174C38]">
                Panduan Agronomi
              </span>
            </div>
          </Card>
        );
      })}
    </div>
  );
}

/* ============================================================================
 * 5. REPORTING & DATASET INTELLIGENCE (/admin/reports) — With Official Preview
 * ========================================================================== */

export function AdminReportsSection({
  bundle,
  effectiveRegion,
  curatedReadyCount,
  onExportCuratedCsv,
  onExportCuratedJson,
  onExportFarmsCsv,
  onPrintPdf,
}: {
  bundle: AdminDashboardBundle;
  effectiveRegion: string;
  curatedReadyCount: number;
  onExportCuratedCsv: () => void;
  onExportCuratedJson: () => void;
  onExportFarmsCsv: () => void;
  onPrintPdf: () => void;
}) {
  const generatedLabel = formatIndonesianDate(new Date().toISOString());

  return (
    <div className="space-y-5">
      {/* Export Action Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="flex flex-col justify-between p-5 gap-4">
          <div className="space-y-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[#D3E6DA] bg-[#EAF4EE] text-[#174C38]">
              <FileJson className="h-5 w-5" />
            </div>
            <h2 className="font-display text-base font-bold text-[#18231E]">
              Dataset Terkurasi AI
            </h2>
            <p className="text-xs leading-relaxed text-[#66766D]">
              Ekspor sampel yang sudah berstatus <strong>Disetujui</strong> atau{' '}
              <strong>Dikoreksi</strong> untuk pelatihan ulang{' '}
              <code>MobileNetV3Small</code>.
            </p>
            <div className="rounded-xl bg-[#F6F8F5] px-3 py-2 text-xs">
              Siap ekspor:{' '}
              <strong className="text-[#174C38] tabular-nums">
                {curatedReadyCount} sampel
              </strong>
            </div>
          </div>

          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              className="flex-1"
              leftIcon={<Download className="h-3.5 w-3.5" />}
              onClick={onExportCuratedCsv}
            >
              CSV
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="flex-1 bg-white"
              leftIcon={<Download className="h-3.5 w-3.5" />}
              onClick={onExportCuratedJson}
            >
              JSON
            </Button>
          </div>
        </Card>

        <Card className="flex flex-col justify-between p-5 gap-4">
          <div className="space-y-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[#D3E6DA] bg-[#EAF4EE] text-[#174C38]">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <h2 className="font-display text-base font-bold text-[#18231E]">
              Rekap Kebun &amp; Wilayah
            </h2>
            <p className="text-xs leading-relaxed text-[#66766D]">
              Unduh tabel rekap seluruh kebun terdaftar, tingkat risiko, gejala
              dominan, dan pengamatan cuaca terakhir.
            </p>
            <div className="rounded-xl bg-[#F6F8F5] px-3 py-2 text-xs">
              Total kebun:{' '}
              <strong className="text-[#174C38] tabular-nums">
                {bundle.farms.length} kebun
              </strong>
            </div>
          </div>

          <Button
            type="button"
            size="sm"
            className="w-full"
            leftIcon={<Download className="h-3.5 w-3.5" />}
            onClick={onExportFarmsCsv}
          >
            Unduh Rekap Kebun (CSV)
          </Button>
        </Card>

        <Card className="flex flex-col justify-between p-5 gap-4">
          <div className="space-y-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[#D3E6DA] bg-[#EAF4EE] text-[#174C38]">
              <FileText className="h-5 w-5" />
            </div>
            <h2 className="font-display text-base font-bold text-[#18231E]">
              Laporan Resmi PDF A4
            </h2>
            <p className="text-xs leading-relaxed text-[#66766D]">
              Dokumen monitoring eksekutif siap cetak untuk arsip Dinas
              Pertanian, PPL, dan evaluasi kelompok tani.
            </p>
            <div className="rounded-xl bg-[#F6F8F5] px-3 py-2 text-xs">
              Total scan:{' '}
              <strong className="text-[#174C38] tabular-nums">
                {bundle.overview.totalDiagnoses} pemindaian
              </strong>
            </div>
          </div>

          <Button
            type="button"
            size="sm"
            className="w-full"
            leftIcon={<FileText className="h-3.5 w-3.5" />}
            onClick={onPrintPdf}
          >
            Cetak / Simpan PDF A4
          </Button>
        </Card>
      </div>

      {/* Institutional Official Report Preview */}
      <IntelligencePanel
        title="Pratinjau Dokumen Laporan Monitoring Resmi"
        description="Ringkasan langsung berdasarkan data nyata ekosistem sebelum diunduh atau dicetak."
        icon={ShieldCheck}
        iconTone="forest"
        action={
          <span className="text-[11px] font-medium text-[#66766D] tabular-nums">
            Dibuat: {generatedLabel}
          </span>
        }
      >
        <div className="rounded-2xl border border-[#DCE5DA] bg-[#FAFBF9] p-5 space-y-5">
          {/* Institutional Header */}
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#DCE5DA] pb-4">
            <div>
              <p className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-[#174C38]">
                PANENPULSE · Agricultural Intelligence Report
              </p>
              <h3 className="mt-1 font-display text-lg font-bold text-[#102C20]">
                Laporan Monitoring Kesehatan Tanaman Tomat
              </h3>
              <p className="text-xs text-[#5E6D64]">
                Wilayah Cakupan: <strong>{effectiveRegion}</strong>
              </p>
            </div>
            <Badge tone="healthy">Data Nyata Sistem</Badge>
          </div>

          {/* Executive Summary Grid */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: 'Kebun Terdaftar', val: bundle.overview.totalFarms },
              { label: 'Total Skrining AI', val: bundle.overview.totalDiagnoses },
              { label: 'Sampel Terkurasi', val: curatedReadyCount },
              {
                label: 'Peringatan Aktif',
                val: bundle.broadcasts.filter((b) => b.isActive).length,
              },
            ].map((m) => (
              <div
                key={m.label}
                className="rounded-xl border border-[#E4ECE5] bg-white px-3.5 py-2.5"
              >
                <p className="text-[10.5px] text-[#66766D]">{m.label}</p>
                <p className="mt-0.5 font-display text-xl font-bold tabular-nums text-[#18231E]">
                  {m.val}
                </p>
              </div>
            ))}
          </div>

          {/* Distribution Table */}
          <div className="overflow-x-auto rounded-xl border border-[#E4ECE5] bg-white">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E4ECE5] bg-[#F5F8F5] text-[11px] font-semibold text-[#5E6D64]">
                  <th className="px-3.5 py-2.5">Klasifikasi Kelas</th>
                  <th className="px-3.5 py-2.5">Nama Agronomi</th>
                  <th className="px-3.5 py-2.5 text-right">Jumlah Catatan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2EE]">
                {bundle.overview.diseaseDistribution.map((row) => (
                  <tr key={row.diseaseClass}>
                    <td className="px-3.5 py-2">
                      <DiseaseBadge diseaseClass={row.diseaseClass} />
                    </td>
                    <td className="px-3.5 py-2 text-[#18231E]">
                      {DISEASE_GUIDES[row.diseaseClass].indonesianName}
                    </td>
                    <td className="px-3.5 py-2 text-right font-bold tabular-nums text-[#18231E]">
                      {row.count}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="flex items-start gap-2 text-[11px] leading-relaxed text-[#66766D]">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#174C38]" />
            <span>
              <strong>Catatan Metodologi:</strong> Seluruh angka berasal dari
              rekaman diagnosis dan profil kebun aktual pada cakupan wilayah
              aktif. Sampel berstatus terkurasi menggunakan label hasil
              verifikasi petugas PPL.
            </span>
          </p>
        </div>
      </IntelligencePanel>
    </div>
  );
}
