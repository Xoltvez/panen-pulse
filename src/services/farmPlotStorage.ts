import {
  TOMATO_DISEASE_CLASSES,
  type TomatoDiseaseClass,
} from '@/types/domain';

export const MIN_BEDS = 1;
export const MAX_BEDS = 6;
export const MIN_ROWS_PER_BED = 2;
export const MAX_ROWS_PER_BED = 8;
export const DEFAULT_BEDS = 2;
export const DEFAULT_ROWS_PER_BED = 3;

export type TomatoVarietyId = 'servo' | 'tymoti' | 'gondol' | 'cherry';

export interface TomatoVarietySpec {
  id: TomatoVarietyId;
  name: string;
  subtitle: string;
  flowerDays: number;
  fruitSetDays: number;
  harvestDays: number;
}

/**
 * Agronomic phenology milestones in HST (Hari Setelah Tanam Pindah / Days After Transplanting)
 * based on Indonesian commercial tomato cultivation references (Balitsa / Kementan RI).
 */
export const TOMATO_VARIETIES: Record<TomatoVarietyId, TomatoVarietySpec> = {
  servo: {
    id: 'servo',
    name: 'Servo F1',
    subtitle: 'Dataran rendah–menengah · Genjah',
    flowerDays: 25,
    fruitSetDays: 35,
    harvestDays: 62,
  },
  tymoti: {
    id: 'tymoti',
    name: 'Tymoti F1',
    subtitle: 'Determinate · Cepat berbuah',
    flowerDays: 24,
    fruitSetDays: 34,
    harvestDays: 58,
  },
  gondol: {
    id: 'gondol',
    name: 'Apel / Gondol',
    subtitle: 'Dataran tinggi · Indeterminate',
    flowerDays: 30,
    fruitSetDays: 42,
    harvestDays: 72,
  },
  cherry: {
    id: 'cherry',
    name: 'Cherry Sweet',
    subtitle: 'Dompolan lebat · Cepat matang',
    flowerDays: 22,
    fruitSetDays: 31,
    harvestDays: 55,
  },
};

export const TOMATO_VARIETY_LIST: TomatoVarietySpec[] = [
  TOMATO_VARIETIES.servo,
  TOMATO_VARIETIES.tymoti,
  TOMATO_VARIETIES.gondol,
  TOMATO_VARIETIES.cherry,
];

export type GrowthStage =
  'seedling' | 'vegetative' | 'flowering' | 'fruiting' | 'harvest';

export interface PlantSlotData {
  cycleId?: string;
  plantedAt: string; // YYYY-MM-DD
  variety: TomatoVarietyId;
  disease: TomatoDiseaseClass;
  diseaseSource?: 'ai' | 'manual';
  note?: string;
  updatedAt: string;
}

export interface FarmPlotLayout {
  farmId: string;
  bedCount: number;
  rowsPerBed: number;
  slots: Record<number, PlantSlotData>;
  updatedAt: string;
}

export interface PlotGridMetrics {
  bedCount: number;
  rowsPerBed: number;
  slotsPerBed: number;
  totalSlots: number;
}

export interface PlantPlacement {
  index: number;
  bedIndex: number;
  slotInBed: number;
  label: string;
  x: number;
  z: number;
}

export interface PlantPhenologyPrediction {
  hst: number;
  stage: GrowthStage;
  stageLabel: string;
  stressDelayDays: number;
  flowerHst: number;
  fruitSetHst: number;
  harvestHst: number;
  flowerDate: string;
  fruitSetDate: string;
  harvestDate: string;
  daysToFlower: number;
  daysToFruitSet: number;
  daysToHarvest: number;
  progressPct: number;
}

export interface FarmPlotSummary {
  total: number;
  planted: number;
  empty: number;
  healthy: number;
  diseased: number;
  fruitingOrReady: number;
  healthyPct: number;
  diseasedIndices: number[];
  plantedIndices: number[];
  nextFruitDays: number | null;
}

const STORAGE_PREFIX_V2 = 'panenpulse_farm_3d_v2_';
const STORAGE_PREFIX_V1 = 'panenpulse_farm_3d_v1_';

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function offsetIsoDate(baseIsoDate: string, offsetDays: number): string {
  const parts = baseIsoDate.split('-').map(Number);
  const dt =
    parts.length === 3 && parts.every((n) => Number.isFinite(n))
      ? new Date(parts[0]!, parts[1]! - 1, parts[2]!)
      : new Date();
  dt.setDate(dt.getDate() + Math.round(offsetDays));
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatShortIdDate(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
    return isoDate;
  }
  const dt = new Date(parts[0]!, parts[1]! - 1, parts[2]!);
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(dt);
}

export function clampBeds(count: number): number {
  if (!Number.isFinite(count)) return DEFAULT_BEDS;
  return Math.max(MIN_BEDS, Math.min(MAX_BEDS, Math.round(count)));
}

export function clampRowsPerBed(rows: number): number {
  if (!Number.isFinite(rows)) return DEFAULT_ROWS_PER_BED;
  return Math.max(
    MIN_ROWS_PER_BED,
    Math.min(MAX_ROWS_PER_BED, Math.round(rows))
  );
}

export function getPlotGridMetrics(
  bedCount: number,
  rowsPerBed: number
): PlotGridMetrics {
  const b = clampBeds(bedCount);
  const r = clampRowsPerBed(rowsPerBed);
  const slotsPerBed = r * 2;
  return {
    bedCount: b,
    rowsPerBed: r,
    slotsPerBed,
    totalSlots: b * slotsPerBed,
  };
}

export function getPlantPlacement(
  index: number,
  bedCount: number,
  rowsPerBed: number
): PlantPlacement {
  const {
    bedCount: b,
    rowsPerBed: r,
    slotsPerBed,
    totalSlots,
  } = getPlotGridMetrics(bedCount, rowsPerBed);
  const safeIdx = Math.max(0, Math.min(totalSlots - 1, index));
  const bedIndex = Math.min(b - 1, Math.floor(safeIdx / slotsPerBed));
  const slotInBed = safeIdx - bedIndex * slotsPerBed;

  const col = slotInBed % 2;
  const row = Math.floor(slotInBed / 2);

  const bedPitch = 2.4;
  const rowPitch = 0.92;
  const colOffset = 0.42;

  const bedCenterX = (bedIndex - (b - 1) / 2) * bedPitch;
  const x = bedCenterX + (col === 0 ? -colOffset : colOffset);
  const z = (row - (r - 1) / 2) * rowPitch;

  return {
    index: safeIdx,
    bedIndex,
    slotInBed,
    label: `B${bedIndex + 1}-${slotInBed + 1}`,
    x,
    z,
  };
}

export function predictPlantPhenology(
  slot: PlantSlotData,
  previewOffsetDays = 0
): PlantPhenologyPrediction {
  const spec = TOMATO_VARIETIES[slot.variety] ?? TOMATO_VARIETIES.servo;

  // Disease stress slows down reproductive milestones if left untreated
  const stressDelayDays =
    slot.disease === 'Healthy'
      ? 0
      : slot.disease === 'Late Blight' || slot.disease === 'Target Spot'
        ? 5
        : 3;

  const flowerHst = spec.flowerDays + stressDelayDays;
  const fruitSetHst = spec.fruitSetDays + stressDelayDays;
  const harvestHst = spec.harvestDays + stressDelayDays;

  const parts = slot.plantedAt.split('-').map(Number);
  const plantedDate =
    parts.length === 3 && parts.every((n) => Number.isFinite(n))
      ? new Date(parts[0]!, parts[1]! - 1, parts[2]!)
      : new Date();
  plantedDate.setHours(0, 0, 0, 0);

  const now = new Date();
  now.setHours(0, 0, 0, 0);

  const rawDiffDays = Math.floor(
    (now.getTime() - plantedDate.getTime()) / (1000 * 60 * 60 * 24)
  );
  const hst = Math.max(0, rawDiffDays + Math.round(previewOffsetDays));

  let stage: GrowthStage = 'seedling';
  let stageLabel = 'Bibit Awal';
  if (hst >= harvestHst) {
    stage = 'harvest';
    stageLabel = 'Siap Panen';
  } else if (hst >= fruitSetHst) {
    stage = 'fruiting';
    stageLabel = 'Muncul Buah Muda';
  } else if (hst >= flowerHst) {
    stage = 'flowering';
    stageLabel = 'Fase Berbunga';
  } else if (hst >= 14) {
    stage = 'vegetative';
    stageLabel = 'Vegetatif Rimbun';
  }

  const daysToFlower = Math.max(0, flowerHst - hst);
  const daysToFruitSet = Math.max(0, fruitSetHst - hst);
  const daysToHarvest = Math.max(0, harvestHst - hst);

  const flowerDate = offsetIsoDate(slot.plantedAt, flowerHst);
  const fruitSetDate = offsetIsoDate(slot.plantedAt, fruitSetHst);
  const harvestDate = offsetIsoDate(slot.plantedAt, harvestHst);

  const progressPct = Math.min(100, Math.round((hst / harvestHst) * 100));

  return {
    hst,
    stage,
    stageLabel,
    stressDelayDays,
    flowerHst,
    fruitSetHst,
    harvestHst,
    flowerDate,
    fruitSetDate,
    harvestDate,
    daysToFlower,
    daysToFruitSet,
    daysToHarvest,
    progressPct,
  };
}

export function isValidDiseaseClass(
  value: unknown
): value is TomatoDiseaseClass {
  return (
    typeof value === 'string' &&
    (TOMATO_DISEASE_CLASSES as readonly string[]).includes(value)
  );
}

export function isValidVariety(value: unknown): value is TomatoVarietyId {
  return (
    value === 'servo' ||
    value === 'tymoti' ||
    value === 'gondol' ||
    value === 'cherry'
  );
}

function createInitialLayout(farmId: string): FarmPlotLayout {
  return {
    farmId,
    bedCount: DEFAULT_BEDS,
    rowsPerBed: DEFAULT_ROWS_PER_BED,
    slots: {},
    updatedAt: new Date().toISOString(),
  };
}

// A saved but empty layout is an intentional choice, including in the demo.
export function canSeedFarmPlot(farmId: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return [STORAGE_PREFIX_V2, STORAGE_PREFIX_V1].every(
      (prefix) => window.localStorage.getItem(prefix + farmId) === null
    );
  } catch {
    return false;
  }
}

export function loadFarmPlotLayout(farmId: string): FarmPlotLayout {
  const fallback = createInitialLayout(farmId);
  if (typeof window === 'undefined') return fallback;

  try {
    const rawV2 = window.localStorage.getItem(`${STORAGE_PREFIX_V2}${farmId}`);
    if (rawV2) {
      const parsed = JSON.parse(rawV2) as Partial<FarmPlotLayout>;
      const bedCount = clampBeds(parsed.bedCount ?? DEFAULT_BEDS);
      const rowsPerBed = clampRowsPerBed(
        parsed.rowsPerBed ?? DEFAULT_ROWS_PER_BED
      );
      const { totalSlots } = getPlotGridMetrics(bedCount, rowsPerBed);
      const cleanedSlots: Record<number, PlantSlotData> = {};

      if (parsed.slots && typeof parsed.slots === 'object') {
        for (const [k, slot] of Object.entries(parsed.slots)) {
          const idx = Number(k);
          if (
            Number.isInteger(idx) &&
            idx >= 0 &&
            idx < totalSlots &&
            slot &&
            typeof slot === 'object'
          ) {
            cleanedSlots[idx] = {
              cycleId:
                typeof slot.cycleId === 'string' ? slot.cycleId : undefined,
              plantedAt:
                typeof slot.plantedAt === 'string' && slot.plantedAt.length >= 8
                  ? slot.plantedAt
                  : getTodayIsoDate(),
              variety: isValidVariety(slot.variety) ? slot.variety : 'servo',
              disease: isValidDiseaseClass(slot.disease)
                ? slot.disease
                : 'Healthy',
              diseaseSource:
                slot.diseaseSource === 'ai' || slot.diseaseSource === 'manual'
                  ? slot.diseaseSource
                  : undefined,
              note: typeof slot.note === 'string' ? slot.note : undefined,
              updatedAt:
                typeof slot.updatedAt === 'string'
                  ? slot.updatedAt
                  : fallback.updatedAt,
            };
          }
        }
      }

      return {
        farmId,
        bedCount,
        rowsPerBed,
        slots: cleanedSlots,
        updatedAt:
          typeof parsed.updatedAt === 'string'
            ? parsed.updatedAt
            : fallback.updatedAt,
      };
    }

    // Seamless migration from v1 if present
    const rawV1 = window.localStorage.getItem(`${STORAGE_PREFIX_V1}${farmId}`);
    if (rawV1) {
      const v1 = JSON.parse(rawV1) as {
        plantCount?: number;
        plants?: Record<
          string,
          { disease?: unknown; note?: unknown; updatedAt?: unknown }
        >;
      };
      const oldCount = Math.max(4, Math.min(48, Number(v1.plantCount) || 12));
      const bedCount = clampBeds(
        oldCount <= 6 ? 1 : oldCount <= 16 ? 2 : oldCount <= 36 ? 3 : 4
      );
      const rowsPerBed = clampRowsPerBed(Math.ceil(oldCount / (bedCount * 2)));
      const { totalSlots } = getPlotGridMetrics(bedCount, rowsPerBed);
      const today = getTodayIsoDate();
      const slots: Record<number, PlantSlotData> = {};

      for (let i = 0; i < Math.min(oldCount, totalSlots); i++) {
        const oldMarker = v1.plants?.[i];
        slots[i] = {
          plantedAt: offsetIsoDate(today, -38),
          variety: 'servo',
          disease: isValidDiseaseClass(oldMarker?.disease)
            ? oldMarker.disease
            : 'Healthy',
          note:
            typeof oldMarker?.note === 'string' ? oldMarker.note : undefined,
          updatedAt:
            typeof oldMarker?.updatedAt === 'string'
              ? oldMarker.updatedAt
              : fallback.updatedAt,
        };
      }

      const migrated: FarmPlotLayout = {
        farmId,
        bedCount,
        rowsPerBed,
        slots,
        updatedAt: new Date().toISOString(),
      };
      saveFarmPlotLayout(migrated);
      return migrated;
    }

    return fallback;
  } catch {
    return fallback;
  }
}

export function saveFarmPlotLayout(layout: FarmPlotLayout): boolean {
  if (typeof window === 'undefined') return false;
  const bedCount = clampBeds(layout.bedCount);
  const rowsPerBed = clampRowsPerBed(layout.rowsPerBed);
  const { totalSlots } = getPlotGridMetrics(bedCount, rowsPerBed);
  const prunedSlots: Record<number, PlantSlotData> = {};

  for (const [k, slot] of Object.entries(layout.slots)) {
    const idx = Number(k);
    if (Number.isInteger(idx) && idx >= 0 && idx < totalSlots && slot) {
      prunedSlots[idx] = slot;
    }
  }

  const normalized: FarmPlotLayout = {
    farmId: layout.farmId,
    bedCount,
    rowsPerBed,
    slots: prunedSlots,
    updatedAt: new Date().toISOString(),
  };

  try {
    window.localStorage.setItem(
      `${STORAGE_PREFIX_V2}${layout.farmId}`,
      JSON.stringify(normalized)
    );
    return true;
  } catch {
    return false;
  }
}

export function summarizeFarmPlot(
  layout: FarmPlotLayout,
  previewOffsetDays = 0
): FarmPlotSummary {
  const { totalSlots } = getPlotGridMetrics(layout.bedCount, layout.rowsPerBed);
  const diseasedIndices: number[] = [];
  const plantedIndices: number[] = [];
  let fruitingOrReady = 0;
  let nextFruitDays: number | null = null;

  for (let i = 0; i < totalSlots; i++) {
    const slot = layout.slots[i];
    if (!slot) continue;
    plantedIndices.push(i);

    if (slot.disease !== 'Healthy') {
      diseasedIndices.push(i);
    }

    const pred = predictPlantPhenology(slot, previewOffsetDays);
    if (pred.stage === 'fruiting' || pred.stage === 'harvest') {
      fruitingOrReady++;
    } else if (nextFruitDays === null || pred.daysToFruitSet < nextFruitDays) {
      nextFruitDays = pred.daysToFruitSet;
    }
  }

  const planted = plantedIndices.length;
  const empty = Math.max(0, totalSlots - planted);
  const diseased = diseasedIndices.length;
  const healthy = Math.max(0, planted - diseased);
  const healthyPct = planted > 0 ? Math.round((healthy / planted) * 100) : 100;

  return {
    total: totalSlots,
    planted,
    empty,
    healthy,
    diseased,
    fruitingOrReady,
    healthyPct,
    diseasedIndices,
    plantedIndices,
    nextFruitDays,
  };
}

/**
 * Applies an AI leaf diagnosis result directly onto a specific 3D planting slot
 * inside the user's farm layout and persists it.
 */
export function applyDiagnosisToFarmSlot(
  farmId: string,
  slotIndex: number,
  disease: TomatoDiseaseClass,
  note?: string,
  expectedUpdate?: string
): { layout: FarmPlotLayout; label: string } {
  const layout = loadFarmPlotLayout(farmId);
  const { totalSlots } = getPlotGridMetrics(layout.bedCount, layout.rowsPerBed);
  const safeIdx = slotIndex;
  const placement = getPlantPlacement(
    safeIdx,
    layout.bedCount,
    layout.rowsPerBed
  );
  const existing = layout.slots[safeIdx];
  if (
    !Number.isInteger(slotIndex) ||
    slotIndex < 0 ||
    slotIndex >= totalSlots ||
    !existing ||
    (expectedUpdate && existing.updatedAt !== expectedUpdate)
  ) {
    throw new Error(
      'Riwayat tersimpan, tetapi petak berubah. Periksa kembali denah kebun.'
    );
  }
  const nowIso = new Date().toISOString();
  const nextSlot: PlantSlotData = {
    ...existing,
    disease,
    diseaseSource: 'ai',
    note: note?.trim() || existing.note,
    updatedAt: nowIso,
  };
  const nextLayout: FarmPlotLayout = {
    ...layout,
    slots: {
      ...layout.slots,
      [safeIdx]: nextSlot,
    },
    updatedAt: nowIso,
  };

  if (!saveFarmPlotLayout(nextLayout))
    throw new Error(
      'Riwayat tersimpan tetapi denah lokal tidak dapat diperbarui.'
    );
  return { layout: nextLayout, label: placement.label };
}

/**
 * Extracts a marked farm plant slot (e.g. "[Petak B1-4]") from diagnosis notes
 * and resolves its exact slot index within the farm's saved 3D plot layout.
 */
export function parseFarmSlotFromNotes(
  farmId: string,
  notes?: string | null
): { slotIndex: number; label: string } | null {
  if (!farmId || !notes) return null;
  const match = notes.match(/\[Petak\s+B(\d+)-(\d+)\]/i);
  if (!match) return null;

  const bedNum = Number(match[1]);
  const slotNum = Number(match[2]);
  if (!Number.isInteger(bedNum) || !Number.isInteger(slotNum)) return null;

  const layout = loadFarmPlotLayout(farmId);
  const { bedCount, slotsPerBed } = getPlotGridMetrics(
    layout.bedCount,
    layout.rowsPerBed
  );

  const bedIdx = bedNum - 1;
  const slotInBed = slotNum - 1;
  if (
    bedIdx < 0 ||
    bedIdx >= bedCount ||
    slotInBed < 0 ||
    slotInBed >= slotsPerBed
  ) {
    return null;
  }

  return {
    slotIndex: bedIdx * slotsPerBed + slotInBed,
    label: `B${bedNum}-${slotNum}`,
  };
}

export function buildFarmSlotLink(
  farmId: string,
  notes?: string | null
): { to: string; slotLabel: string | null } {
  const parsed = parseFarmSlotFromNotes(farmId, notes);
  const base = `/farms?farmId=${encodeURIComponent(farmId)}`;
  if (!parsed) {
    return { to: base, slotLabel: null };
  }
  return {
    to: `${base}&slot=${parsed.slotIndex}`,
    slotLabel: parsed.label,
  };
}

export interface FarmSlotLinkInspection {
  to: string;
  slotIndex: number | null;
  slotLabel: string | null;
  currentSlot: PlantSlotData | null;
}

/**
 * Inspects both the deep-link URL and the live 3D farm slot state for a saved diagnosis record,
 * allowing History views to show whether the plant's live status has changed since the scan.
 */
export function inspectFarmSlotFromNotes(
  farmId: string,
  notes?: string | null
): FarmSlotLinkInspection {
  const parsed = parseFarmSlotFromNotes(farmId, notes);
  const base = `/farms?farmId=${encodeURIComponent(farmId)}`;
  if (!parsed) {
    return {
      to: base,
      slotIndex: null,
      slotLabel: null,
      currentSlot: null,
    };
  }
  const layout = loadFarmPlotLayout(farmId);
  return {
    to: `${base}&slot=${parsed.slotIndex}`,
    slotIndex: parsed.slotIndex,
    slotLabel: parsed.label,
    currentSlot: layout.slots[parsed.slotIndex] ?? null,
  };
}
