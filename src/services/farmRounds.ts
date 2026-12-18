import {
  isValidDiseaseClass,
  isValidVariety,
  getPlantPlacement,
  getPlotGridMetrics,
  type FarmPlotLayout,
  type PlantSlotData,
} from './farmPlotStorage';

export const outcomes = {
  same: 'Tidak berubah',
  changed: 'Ada perubahan',
  later: 'Ditunda',
} as const;
export interface Visit {
  snapshot?: FarmPlotLayout;
  day: string;
  time: string;
  label: string;
  cycle: string;
  outcome: keyof typeof outcomes;
  note: string;
}
export function cycleOf(slot: PlantSlotData) {
  return slot.cycleId ?? 'awal';
}
export function remapBeds(layout: FarmPlotLayout, beds: number, rows: number) {
  const slots: FarmPlotLayout['slots'] = {};
  for (const [key, slot] of Object.entries(layout.slots)) {
    const p = getPlantPlacement(+key, layout.bedCount, layout.rowsPerBed);
    if (p.bedIndex >= beds || p.slotInBed >= rows * 2) return null;
    slots[p.bedIndex * rows * 2 + p.slotInBed] = slot;
  }
  return slots;
}

export function roundPlan(
  layout: FarmPlotLayout,
  log: Visit[],
  day: string,
  limit: number,
  fromRight = false
) {
  const { bedCount, rowsPerBed } = layout;
  const { totalSlots } = getPlotGridMetrics(bedCount, rowsPerBed);
  const plots = Array.from({ length: totalSlots }, (_, i) => {
    const p = getPlantPlacement(i, bedCount, rowsPerBed);
    const slot = layout.slots[i];
    const last = slot
      ? log.find(
          (v) => v.label === p.label && v.cycle === cycleOf(slot) && v.day <= day
        )
      : undefined;
    const today = last?.day === day ? last : undefined;
    return { ...p, slot, last, today };
  });
  const done = plots.filter((p) => p.today && p.today.outcome !== 'later');
  const changed = done.filter((p) => p.today?.outcome === 'changed');
  const open = plots.filter((p) => p.slot && !p.today);
  const ranked = open
    .map((p) => {
      const adjacent = changed.find(
        (c) => c.bedIndex === p.bedIndex && Math.hypot(c.x - p.x, c.z - p.z) < 1.01
      );
      const reason = adjacent
        ? 'Bandingkan dengan petak ' + adjacent.label + ' di sebelahnya.'
        : p.last?.outcome === 'changed'
          ? 'Ada perubahan pada ronda terakhir.'
          : p.slot!.disease !== 'Healthy'
            ? 'Periksa kembali catatan gejala.'
            : !p.last
              ? 'Belum ada catatan ronda.'
              : 'Cek ulang setelah kunjungan ' + p.last.day + '.';
      const priority = adjacent
        ? 3
        : p.last?.outcome === 'changed'
          ? 2
          : p.slot!.disease !== 'Healthy'
            ? 1
            : 0;
      return { ...p, reason, priority };
    })
    .sort(
      (a, b) =>
        b.priority - a.priority ||
        (a.last?.time ?? '').localeCompare(b.last?.time ?? '')
    );
  // Select evidence first. Evaluate at most 6! visit orders across bed ends.
  const picks = ranked.slice(0, Math.min(6, Math.max(0, limit - done.length)));
  const start = done.sort((a, b) => b.today!.time.localeCompare(a.today!.time))[0] ?? {
    x: (fromRight ? 1 : -1) * bedCount * 1.2,
    z: rowsPerBed * 0.46 + 0.42,
    bedIndex: -1,
  };
  let best = Infinity,
    route: typeof picks = [];
  function walk(
    a: Pick<typeof start, 'x' | 'z' | 'bedIndex'>,
    left: typeof picks,
    path: typeof picks,
    cost: number
  ) {
    if (cost >= best) return;
    if (!left.length) {
      best = cost;
      route = path;
      return;
    }
    for (const b of left) {
      const dz =
        a.bedIndex === b.bedIndex
          ? Math.abs(a.z - b.z)
          : rowsPerBed * 0.92 + 0.84 - Math.abs(a.z + b.z);
      walk(
        b,
        left.filter((c) => c !== b),
        [...path, b],
        cost + Math.abs(a.x - b.x) + dz
      );
    }
  }
  walk(start, picks, [], 0);
  return { plots, route, done, changed, ranked };
}
// Archive only plot attributes needed by the renderer. Keep private notes out.
export function captureLayout(layout: FarmPlotLayout): FarmPlotLayout {
  const slots: FarmPlotLayout['slots'] = {};
  for (const [k, p] of Object.entries(layout.slots)) {
    const { plantedAt, disease, cycleId, updatedAt, variety } = p;
    slots[Number(k)] = { plantedAt, disease, cycleId, updatedAt, variety };
  }
  return { ...layout, slots };
}

function validSnapshot(s: FarmPlotLayout) {
  if (
    !s ||
    !Number.isInteger(s.bedCount) ||
    !Number.isInteger(s.rowsPerBed) ||
    !s.slots
  )
    return false;
  const grid = getPlotGridMetrics(s.bedCount, s.rowsPerBed);
  return (
    grid.bedCount === s.bedCount &&
    grid.rowsPerBed === s.rowsPerBed &&
    Object.entries(s.slots).every(
      ([key, p]) =>
        Number.isInteger(+key) &&
        +key >= 0 &&
        +key < grid.totalSlots &&
        p &&
        typeof p.plantedAt === 'string' &&
        isValidDiseaseClass(p.disease) &&
        isValidVariety(p.variety)
    )
  );
}

export function readVisits(key: string): Visit[] {
  const data: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
  if (
    !Array.isArray(data) ||
    data.some(
      (v) =>
        !v ||
        (v.snapshot !== undefined && !validSnapshot(v.snapshot)) ||
        typeof v.day !== 'string' ||
        !Number.isFinite(Date.parse(v.day)) ||
        typeof v.time !== 'string' ||
        typeof v.note !== 'string' ||
        typeof v.label !== 'string' ||
        typeof v.cycle !== 'string' ||
        !Object.hasOwn(outcomes, v.outcome)
    )
  )
    throw new Error('Catatan ronda tidak dapat dibaca.');
  return data;
}
