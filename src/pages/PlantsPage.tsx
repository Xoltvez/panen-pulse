import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Leaf,
  Pencil,
  Plus,
  Search,
  Sprout,
  Trash2,
} from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Alert } from '@/components/ui/Alert';
import { Skeleton } from '@/components/ui/Skeleton';
import { ResponsiveModal } from '@/components/ui/ResponsiveModal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { SelectDropdown } from '@/components/ui/SelectDropdown';
import { DiseaseLeafIllustration } from '@/components/ui/DiseaseLeafIllustration';
import { MetricIllustration } from '@/components/ui/MetricIllustration';
import { useAuth } from '@/hooks/useAuth';
import { getCachedFarms, listFarms } from '@/services/farmService';
import {
  TOMATO_VARIETIES,
  TOMATO_VARIETY_LIST,
  formatShortIdDate,
  getPlantPlacement,
  getPlotGridMetrics,
  getTodayIsoDate,
  loadFarmPlotLayout,
  offsetIsoDate,
  predictPlantPhenology,
  saveFarmPlotLayout,
  type PlantSlotData,
  type TomatoVarietyId,
} from '@/services/farmPlotStorage';
import { DISEASE_GUIDES } from '@/data/diseases';
import {
  TOMATO_DISEASE_CLASSES,
  type Farm,
  type TomatoDiseaseClass,
} from '@/types/domain';

type PlantFilter = 'all' | 'healthy' | 'diseased' | 'harvest';

interface PlantListItem {
  key: string;
  farmId: string;
  farmName: string;
  farmLocation: string;
  slotIndex: number;
  slotLabel: string;
  slot: PlantSlotData;
  hst: number;
  stageLabel: string;
  daysToHarvest: number;
  harvestDate: string;
  isHarvestReady: boolean;
}

const AGE_PRESETS = [
  { label: 'Bibit', days: 0 },
  { label: 'Vegetatif', days: 18 },
  { label: 'Berbunga', days: 28 },
  { label: 'Berbuah', days: 40 },
  { label: 'Siap Panen', days: 62 },
] as const;

function computeAgeDays(plantedAt: string, todayIso: string): number {
  const parse = (iso: string) => {
    const parts = iso.split('-').map(Number);
    if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
      return null;
    }
    const d = new Date(parts[0]!, parts[1]! - 1, parts[2]!);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  };
  const pMs = parse(plantedAt);
  const tMs = parse(todayIso);
  if (pMs === null || tMs === null) return 0;
  return Math.max(0, Math.min(180, Math.round((tMs - pMs) / 86_400_000)));
}

export function PlantsPage() {
  const { user, isConfigured } = useAuth();
  const [farms, setFarms] = useState<Farm[]>(() => getCachedFarms() ?? []);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedFarmId, setSelectedFarmId] = useState<string>('all');
  const [filter, setFilter] = useState<PlantFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [version, setVersion] = useState(0);

  // Add / Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPlant, setEditingPlant] = useState<PlantListItem | null>(null);
  const [targetFarmId, setTargetFarmId] = useState<string>('');
  const [targetSlotIndex, setTargetSlotIndex] = useState<string>('');
  const [variety, setVariety] = useState<TomatoVarietyId>('servo');
  const [plantedAt, setPlantedAt] = useState<string>(() => getTodayIsoDate());
  const [disease, setDisease] = useState<TomatoDiseaseClass>('Healthy');
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [plantToDelete, setPlantToDelete] = useState<PlantListItem | null>(null);
  const [todayIso, setTodayIso] = useState<string>(() => getTodayIsoDate());

  useEffect(() => {
    const syncDay = () => {
      const latest = getTodayIsoDate();
      setTodayIso((prev) => (prev === latest ? prev : latest));
    };
    const intervalId = window.setInterval(syncDay, 60_000);
    window.addEventListener('focus', syncDay);
    document.addEventListener('visibilitychange', syncDay);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', syncDay);
      document.removeEventListener('visibilitychange', syncDay);
    };
  }, []);

  useEffect(() => {
    if (!user || !isConfigured) return;
    if (getCachedFarms() === undefined) setIsLoading(true);
    listFarms()
      .then((data) => setFarms(data))
      .catch((err) =>
        setError(
          err instanceof Error ? err.message : 'Gagal memuat daftar kebun.'
        )
      )
      .finally(() => setIsLoading(false));
  }, [user, isConfigured]);

  const scopedFarms = useMemo(() => {
    if (selectedFarmId === 'all') return farms;
    return farms.filter((f) => f.id === selectedFarmId);
  }, [farms, selectedFarmId]);

  const { allPlants, totalCapacity } = useMemo(() => {
    void version;
    void todayIso;
    const items: PlantListItem[] = [];
    let capacity = 0;

    for (const farm of scopedFarms) {
      const layout = loadFarmPlotLayout(farm.id);
      const { totalSlots } = getPlotGridMetrics(
        layout.bedCount,
        layout.rowsPerBed
      );
      capacity += totalSlots;

      for (let i = 0; i < totalSlots; i++) {
        const slot = layout.slots[i];
        if (!slot) continue;
        const placement = getPlantPlacement(i, layout.bedCount, layout.rowsPerBed);
        const pheno = predictPlantPhenology(slot, 0);
        items.push({
          key: `${farm.id}:${i}`,
          farmId: farm.id,
          farmName: farm.name,
          farmLocation: farm.location,
          slotIndex: i,
          slotLabel: placement.label,
          slot,
          hst: pheno.hst,
          stageLabel: pheno.stageLabel,
          daysToHarvest: pheno.daysToHarvest,
          harvestDate: pheno.harvestDate,
          isHarvestReady: pheno.stage === 'harvest',
        });
      }
    }

    items.sort((a, b) => {
      const aDis = a.slot.disease !== 'Healthy' ? 0 : 1;
      const bDis = b.slot.disease !== 'Healthy' ? 0 : 1;
      if (aDis !== bDis) return aDis - bDis;
      return a.daysToHarvest - b.daysToHarvest;
    });

    return { allPlants: items, totalCapacity: capacity };
  }, [scopedFarms, version, todayIso]);

  const counts = useMemo(() => {
    const healthy = allPlants.filter((p) => p.slot.disease === 'Healthy').length;
    const diseased = allPlants.length - healthy;
    const harvest = allPlants.filter((p) => p.isHarvestReady).length;
    return { total: allPlants.length, healthy, diseased, harvest };
  }, [allPlants]);

  const filteredPlants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allPlants.filter((item) => {
      if (filter === 'healthy' && item.slot.disease !== 'Healthy') return false;
      if (filter === 'diseased' && item.slot.disease === 'Healthy') return false;
      if (filter === 'harvest' && !item.isHarvestReady) return false;
      if (!q) return true;
      const hay = [
        item.slotLabel,
        item.farmName,
        TOMATO_VARIETIES[item.slot.variety].name,
        item.stageLabel,
        DISEASE_GUIDES[item.slot.disease].indonesianName,
        item.slot.note ?? '',
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [allPlants, filter, searchQuery]);

  const emptySlotsForTargetFarm = useMemo(() => {
    void version;
    if (!targetFarmId) return [];
    const layout = loadFarmPlotLayout(targetFarmId);
    const { totalSlots } = getPlotGridMetrics(
      layout.bedCount,
      layout.rowsPerBed
    );
    const empties: Array<{ value: string; label: string }> = [];
    for (let i = 0; i < totalSlots; i++) {
      if (!layout.slots[i]) {
        const p = getPlantPlacement(i, layout.bedCount, layout.rowsPerBed);
        empties.push({
          value: String(i),
          label: `${p.label} (Bedengan ${p.bedIndex + 1} · Posisi ${p.slotInBed + 1})`,
        });
      }
    }
    return empties;
  }, [targetFarmId, version]);

  useEffect(() => {
    if (!modalOpen || editingPlant) return;
    if (emptySlotsForTargetFarm.length > 0) {
      const stillValid = emptySlotsForTargetFarm.some(
        (s) => s.value === targetSlotIndex
      );
      if (!stillValid) {
        setTargetSlotIndex(emptySlotsForTargetFarm[0]!.value);
      }
    } else {
      setTargetSlotIndex('');
    }
  }, [modalOpen, editingPlant, emptySlotsForTargetFarm, targetSlotIndex]);

  const openAddModal = () => {
    const initialFarmId =
      selectedFarmId !== 'all' ? selectedFarmId : farms[0]?.id ?? '';
    setEditingPlant(null);
    setTargetFarmId(initialFarmId);
    setVariety('servo');
    setPlantedAt(getTodayIsoDate());
    setDisease('Healthy');
    setNote('');
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (item: PlantListItem) => {
    setEditingPlant(item);
    setTargetFarmId(item.farmId);
    setTargetSlotIndex(String(item.slotIndex));
    setVariety(item.slot.variety);
    setPlantedAt(item.slot.plantedAt);
    setDisease(item.slot.disease);
    setNote(item.slot.note ?? '');
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmitPlant = (e: FormEvent) => {
    e.preventDefault();
    if (!targetFarmId) {
      setFormError('Pilih kebun terlebih dahulu.');
      return;
    }
    if (targetSlotIndex === '') {
      setFormError(
        'Semua petak pada kebun ini sudah terisi. Tambah jumlah bedengan/lubang di Kebun 3D terlebih dahulu.'
      );
      return;
    }

    const slotIdx = Number(targetSlotIndex);
    const layout = loadFarmPlotLayout(targetFarmId);
    const nowIso = new Date().toISOString();
    const existing = layout.slots[slotIdx];

    const nextLayout = {
      ...layout,
      slots: {
        ...layout.slots,
        [slotIdx]: {
          cycleId: existing ? existing.cycleId : nowIso,
          plantedAt: plantedAt || todayIso,
          variety,
          disease,
          diseaseSource:
            editingPlant && existing?.disease === disease
              ? existing.diseaseSource
              : ('manual' as const),
          note: note.trim() || undefined,
          updatedAt: nowIso,
        },
      },
      updatedAt: nowIso,
    };

    if (!saveFarmPlotLayout(nextLayout)) {
      setFormError('Tanaman belum tersimpan. Periksa ruang penyimpanan perangkat.');
      return;
    }
    setVersion((v) => v + 1);
    setModalOpen(false);
  };

  const handleConfirmDeletePlant = () => {
    if (!plantToDelete) return;
    const layout = loadFarmPlotLayout(plantToDelete.farmId);
    const nextSlots = { ...layout.slots };
    delete nextSlots[plantToDelete.slotIndex];
    saveFarmPlotLayout({
      ...layout,
      slots: nextSlots,
      updatedAt: new Date().toISOString(),
    });
    setPlantToDelete(null);
    setVersion((v) => v + 1);
  };

  const currentAgeDays = computeAgeDays(plantedAt, todayIso);

  return (
    <AppShell
      title="Data Tanaman"
      subtitle="Daftar seluruh tanaman tomat dari Kebun 3D beserta tambah & ubah data tanaman secara manual."
      headerRight={
        user && isConfigured ? (
          <div className="flex flex-wrap items-center gap-2">
            {farms.length > 0 && (
              <>
                <SelectDropdown
                  ariaLabel="Filter Kebun"
                  value={selectedFarmId}
                  onChange={setSelectedFarmId}
                  options={[
                    { value: 'all', label: `Semua Kebun (${farms.length})` },
                    ...farms.map((f) => ({ value: f.id, label: f.name })),
                  ]}
                  triggerClassName="h-10 rounded-full border border-[#E6E8E3] bg-white px-3.5 text-xs font-medium text-[#18231D]"
                />
                <Button
                  type="button"
                  size="sm"
                  className="h-10 rounded-full px-4"
                  onClick={openAddModal}
                  leftIcon={<Plus className="h-4 w-4" />}
                >
                  Tambah Tanaman
                </Button>
              </>
            )}
          </div>
        ) : undefined
      }
    >
      {!isConfigured || !user ? (
        <Alert tone="info" title="Masuk untuk Mengelola Data Tanaman">
          Silakan{' '}
          <Link to="/login" className="font-semibold underline">
            masuk ke akun Anda
          </Link>{' '}
          untuk melihat data tanaman dari Kebun 3D dan menambahkan tanaman baru.
        </Alert>
      ) : isLoading ? (
        <div className="space-y-4">
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
          </div>
          <Skeleton className="h-48" />
        </div>
      ) : error ? (
        <Alert tone="danger">{error}</Alert>
      ) : farms.length === 0 ? (
        <Card>
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <MetricIllustration kind="farm" size="lg" />
            <h3 className="mt-4 text-base font-semibold text-[#18231D]">
              Belum Ada Kebun Terdaftar
            </h3>
            <p className="mt-1 max-w-sm text-xs leading-relaxed text-[#718078]">
              Buat kebun terlebih dahulu di menu Kebun Saya agar Anda bisa
              menambahkan dan memantau data tanaman tomat.
            </p>
            <Link to="/farms" className="mt-5">
              <Button
                size="sm"
                className="rounded-full px-5"
                leftIcon={<Plus className="h-4 w-4" />}
              >
                Buat Kebun Pertama
              </Button>
            </Link>
          </div>
        </Card>
      ) : (
        <div className="space-y-4">
          {/* 4 Compact Summary KPIs */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Card className="p-4">
              <p className="text-xs text-[#718078]">Total Tanaman Aktif</p>
              <p className="mt-1 font-display text-2xl font-semibold text-[#18231D] tabular-nums">
                {counts.total}
                <span className="ml-1 text-xs font-normal text-[#718078]">
                  / {totalCapacity} petak
                </span>
              </p>
            </Card>
            <Card tone="green" className="p-4">
              <p className="text-xs text-white/85">Tanaman Sehat</p>
              <p className="mt-1 font-display text-2xl font-semibold tabular-nums">
                {counts.healthy}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-[#718078]">Bergejala Penyakit</p>
              <p
                className={`mt-1 font-display text-2xl font-semibold tabular-nums ${
                  counts.diseased > 0 ? 'text-[#B91C1C]' : 'text-[#18231D]'
                }`}
              >
                {counts.diseased}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-[#718078]">Siap Panen</p>
              <p className="mt-1 font-display text-2xl font-semibold text-[#174C38] tabular-nums">
                {counts.harvest}
              </p>
            </Card>
          </div>

          {/* Search + Status Filter Bar */}
          <Card className="p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1 max-w-md">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9AA49D]" />
                <input
                  type="search"
                  placeholder="Cari petak (mis. B1-1), kebun, varietas, atau catatan..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-10 w-full rounded-full border border-[#E6E8E3] bg-[#F6F7F4] pl-10 pr-4 text-xs text-[#18231D] placeholder:text-[#9AA49D] focus:border-[#174C38] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'all', label: `Semua (${counts.total})` },
                    { id: 'healthy', label: `Sehat (${counts.healthy})` },
                    { id: 'diseased', label: `Bergejala (${counts.diseased})` },
                    { id: 'harvest', label: `Siap Panen (${counts.harvest})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilter(tab.id)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      filter === tab.id
                        ? 'bg-[#18231D] text-white'
                        : 'bg-[#F6F7F4] text-[#718078] hover:text-[#18231D]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          </Card>

          {/* Plant List */}
          {counts.total === 0 ? (
            <Card>
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#ECFDF5] text-[#174C38]">
                  <Leaf className="h-6 w-6" />
                </div>
                <h3 className="mt-3.5 text-base font-semibold text-[#18231D]">
                  Belum Ada Tanaman di Kebun 3D
                </h3>
                <p className="mt-1 max-w-md text-xs leading-relaxed text-[#718078]">
                  Klik tombol <strong>Tambah Tanaman</strong> untuk memasukkan
                  tanaman baru secara manual (otomatis muncul di Kebun 3D), atau
                  tanam langsung di menu Kebun Saya.
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    className="rounded-full px-5"
                    onClick={openAddModal}
                    leftIcon={<Plus className="h-4 w-4" />}
                  >
                    Tambah Tanaman Pertama
                  </Button>
                  <Link to="/farms">
                    <Button
                      variant="outline"
                      size="sm"
                      className="rounded-full bg-white px-4"
                      leftIcon={<Sprout className="h-4 w-4" />}
                    >
                      Buka Kebun 3D
                    </Button>
                  </Link>
                </div>
              </div>
            </Card>
          ) : filteredPlants.length === 0 ? (
            <Card className="p-8 text-center">
              <p className="text-sm font-semibold text-[#18231D]">
                Tidak ada tanaman yang cocok dengan pencarian/filter
              </p>
              <p className="mt-1 text-xs text-[#718078]">
                Coba ubah kata kunci pencarian atau pilih filter Semua.
              </p>
            </Card>
          ) : (
            <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {filteredPlants.map((item) => {
                const isHealthy = item.slot.disease === 'Healthy';
                const guide = DISEASE_GUIDES[item.slot.disease];
                const badgeTone = isHealthy
                  ? 'healthy'
                  : guide.severity === 'danger'
                    ? 'danger'
                    : 'warning';

                return (
                  <Card
                    key={item.key}
                    interactive
                    className="flex flex-col justify-between p-4"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <DiseaseLeafIllustration
                            disease={item.slot.disease}
                            size="xs"
                            className="h-9 w-9 shrink-0 rounded-xl"
                          />
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#18231D] truncate">
                              Petak {item.slotLabel}
                            </p>
                            <p className="text-xs text-[#718078] truncate">
                              {item.farmName}
                            </p>
                          </div>
                        </div>
                        <Badge tone={badgeTone}>
                          {isHealthy
                            ? 'Sehat'
                            : guide.indonesianName.split(' (')[0]}
                        </Badge>
                      </div>

                      <div className="mt-3 grid grid-cols-2 gap-2 rounded-2xl border border-[#E6E8E3] bg-[#F8FAF7] p-2.5 text-[11px]">
                        <div>
                          <p className="text-[#718078]">Varietas</p>
                          <p className="font-semibold text-[#18231D]">
                            {TOMATO_VARIETIES[item.slot.variety].name}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-[#718078]">Umur &amp; Fase</p>
                          <p className="font-semibold text-[#18231D] tabular-nums">
                            {item.hst} HST · {item.stageLabel}
                          </p>
                        </div>
                        <div className="col-span-2 border-t border-[#E6E8E3] pt-1.5 flex items-center justify-between">
                          <span className="text-[#718078]">Estimasi Panen</span>
                          <span className="font-semibold text-[#174C38] tabular-nums">
                            {item.isHarvestReady
                              ? 'Siap dipanen!'
                              : `~${item.daysToHarvest} hr (${formatShortIdDate(item.harvestDate)})`}
                          </span>
                        </div>
                      </div>

                      {item.slot.note && (
                        <p className="mt-2.5 text-xs text-[#5E6D64] line-clamp-2">
                          {item.slot.note}
                        </p>
                      )}
                    </div>

                    <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-[#E6E8E3] pt-3">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          className="inline-flex items-center gap-1 rounded-full border border-[#DCE3D9] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#18231D] hover:bg-[#F5F7F3] cursor-pointer"
                        >
                          <Pencil className="h-3 w-3" />
                          Ubah
                        </button>
                        <button
                          type="button"
                          onClick={() => setPlantToDelete(item)}
                          className="inline-flex items-center gap-1 rounded-full border border-[#F3C5C4] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                          Cabut
                        </button>
                      </div>

                      <Link
                        to={`/farms?farmId=${encodeURIComponent(item.farmId)}&slot=${item.slotIndex}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#174C38] hover:underline"
                      >
                        <span>Lihat 3D</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Add / Edit Plant Modal */}
      <ResponsiveModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editingPlant
            ? `Ubah Data Petak ${editingPlant.slotLabel}`
            : 'Tambah Tanaman ke Kebun 3D'
        }
        subtitle={
          editingPlant
            ? `${editingPlant.farmName} · Perubahan langsung tersinkron ke Kebun 3D & Analitik.`
            : 'Tanaman baru langsung muncul di denah Kebun 3D dan menu Analitik.'
        }
      >
        <form onSubmit={handleSubmitPlant} className="space-y-3.5">
          {formError && <Alert tone="danger">{formError}</Alert>}

          {!editingPlant && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#5E6D64]">
                  Pilih Kebun
                </label>
                <SelectDropdown
                  ariaLabel="Pilih Kebun"
                  value={targetFarmId}
                  onChange={setTargetFarmId}
                  className="w-full"
                  options={farms.map((f) => ({ value: f.id, label: f.name }))}
                  triggerClassName="h-10 w-full rounded-xl border border-[#DCE3D9] bg-[#F7F9F6] px-3 text-xs font-semibold text-[#18231D]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#5E6D64]">
                  Pilih Petak Kosong ({emptySlotsForTargetFarm.length} tersedia)
                </label>
                {emptySlotsForTargetFarm.length > 0 ? (
                  <SelectDropdown
                    ariaLabel="Pilih Petak Kosong"
                    value={targetSlotIndex}
                    onChange={setTargetSlotIndex}
                    className="w-full"
                    options={emptySlotsForTargetFarm}
                    triggerClassName="h-10 w-full rounded-xl border border-[#DCE3D9] bg-[#F7F9F6] px-3 text-xs font-semibold text-[#18231D]"
                  />
                ) : (
                  <div className="flex h-10 items-center rounded-xl border border-[#F2DDB6] bg-[#FFFBF2] px-3 text-[11px] font-medium text-[#92400E]">
                    Semua petak kebun ini sudah terisi
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#5E6D64]">
                Varietas Bibit Tomat
              </label>
              <SelectDropdown
                ariaLabel="Varietas Bibit Tomat"
                value={variety}
                onChange={(next) => setVariety(next as TomatoVarietyId)}
                className="w-full"
                options={TOMATO_VARIETY_LIST.map((v) => ({
                  value: v.id,
                  label: `${v.name} (Panen ~${v.harvestDays} HST)`,
                }))}
                triggerClassName="h-10 w-full rounded-xl border border-[#DCE3D9] bg-[#F7F9F6] px-3 text-xs font-semibold text-[#18231D]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#5E6D64]">
                Tanggal Tanam
              </label>
              <input
                type="date"
                value={plantedAt}
                max={todayIso}
                onChange={(e) => setPlantedAt(e.target.value || todayIso)}
                className="h-10 w-full rounded-xl border border-[#DCE3D9] bg-[#F7F9F6] px-3 text-xs font-medium text-[#18231D] focus:border-[#174C38] focus:outline-none"
              />
            </div>
          </div>

          {/* Real-Life Age (HST) Presets & Input */}
          <div className="rounded-xl border border-[#DCE5DA] bg-[#F8FAF7] p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#174C38]">
                Umur Asli Tanaman di Kebun (HST)
              </span>
              <div className="inline-flex items-center gap-1.5">
                <input
                  type="number"
                  min={0}
                  max={180}
                  value={currentAgeDays}
                  onChange={(e) => {
                    const days = Math.max(
                      0,
                      Math.min(180, Math.round(Number(e.target.value) || 0))
                    );
                    setPlantedAt(offsetIsoDate(todayIso, -days));
                  }}
                  className="h-7 w-14 rounded-lg border border-[#DCE3D9] bg-white px-2 text-center text-xs font-semibold text-[#18231D] tabular-nums focus:border-[#174C38] focus:outline-none"
                />
                <span className="text-xs text-[#5E6D64]">hari</span>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {AGE_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() =>
                    setPlantedAt(offsetIsoDate(todayIso, -preset.days))
                  }
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                    currentAgeDays === preset.days
                      ? 'border-[#174C38] bg-[#174C38] text-white'
                      : 'border-[#DCE3D9] bg-white text-[#5E6D64] hover:text-[#18231D]'
                  }`}
                >
                  {preset.label} ({preset.days}h)
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#5E6D64]">
              Kondisi Daun Saat Ini
            </label>
            <SelectDropdown
              ariaLabel="Kondisi Daun Saat Ini"
              value={disease}
              onChange={(next) => setDisease(next as TomatoDiseaseClass)}
              className="w-full"
              options={TOMATO_DISEASE_CLASSES.map((cls) => ({
                value: cls,
                label: DISEASE_GUIDES[cls].indonesianName,
              }))}
              triggerClassName="h-10 w-full rounded-xl border border-[#DCE3D9] bg-[#F7F9F6] px-3 text-xs font-semibold text-[#18231D]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#5E6D64]">
              Catatan Singkat (Opsional)
            </label>
            <input
              type="text"
              placeholder="Contoh: Bibit pindah dari polybag, daun sehat"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="h-10 w-full rounded-xl border border-[#DCE3D9] bg-[#F7F9F6] px-3 text-xs text-[#18231D] placeholder:text-[#9AA49D] focus:border-[#174C38] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="rounded-full px-4"
              onClick={() => setModalOpen(false)}
            >
              Batal
            </Button>
            <Button
              type="submit"
              size="sm"
              className="rounded-full px-5"
              disabled={!editingPlant && emptySlotsForTargetFarm.length === 0}
              leftIcon={<Sprout className="h-3.5 w-3.5" />}
            >
              {editingPlant ? 'Simpan Perubahan' : 'Simpan ke Kebun 3D'}
            </Button>
          </div>
        </form>
      </ResponsiveModal>

      <ConfirmDialog
        open={Boolean(plantToDelete)}
        onClose={() => setPlantToDelete(null)}
        onConfirm={handleConfirmDeletePlant}
        title="Yakin ingin mencabut tanaman ini?"
        subtitle="Cabut Tanaman dari Kebun 3D"
        description={
          plantToDelete ? (
            <>
              Tanaman pada{' '}
              <strong className="text-[#18231D]">
                Petak {plantToDelete.slotLabel} ({plantToDelete.farmName})
              </strong>{' '}
              akan dihapus dari denah Kebun 3D.
            </>
          ) : undefined
        }
        confirmLabel="Ya, Cabut Tanaman"
      />
    </AppShell>
  );
}
