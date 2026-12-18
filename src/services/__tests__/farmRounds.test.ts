// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import {
  applyDiagnosisToFarmSlot,
  getPlantPlacement,
  loadFarmPlotLayout,
  saveFarmPlotLayout,
  type FarmPlotLayout,
  type PlantSlotData,
} from '../farmPlotStorage';
import {
  captureLayout,
  remapBeds,
  roundPlan,
  readVisits,
  type Visit,
} from '../farmRounds';
import {
  DEMO_DEFAULT_FARM_ID,
  enableDemoSession,
  listDemoFarms,
} from '../demoAccountService';

const day = '2026-04-12';
const crop: PlantSlotData = {
  plantedAt: day,
  disease: 'Healthy',
  variety: 'servo',
  updatedAt: day,
  cycleId: 'A',
};
function fixture(indices: number[]): FarmPlotLayout {
  return {
    farmId: 'local',
    bedCount: 2,
    rowsPerBed: 4,
    updatedAt: day,
    slots: Object.fromEntries(indices.map((i) => [i, { ...crop }])),
  };
}
const visit: Visit = {
  time: day + 'T08:00:00Z',
  label: 'B1-1',
  day,
  cycle: 'A',
  outcome: 'changed',
  note: '',
};

beforeEach(() => localStorage.clear());
describe('round plan', () => {
  it('does not insert plants for a newly opened farm or allow marking an empty slot', () => {
    expect(loadFarmPlotLayout('new').slots).toEqual({});
    expect(() => applyDiagnosisToFarmSlot('new', 0, 'Healthy')).toThrow();
    expect(roundPlan(fixture([]), [], day, 4).route).toEqual([]);
  });
  it('seeds only demo farms and respects an explicitly cleared layout', () => {
    enableDemoSession();
    const layout = loadFarmPlotLayout(DEMO_DEFAULT_FARM_ID);
    expect(Object.keys(layout.slots).length).toBeGreaterThan(0);
    expect(saveFarmPlotLayout({ ...layout, slots: {} })).toBe(true);
    listDemoFarms();
    expect(loadFarmPlotLayout(DEMO_DEFAULT_FARM_ID).slots).toEqual({});
  });
  it('initializes an older demo with no layout but leaves a deleted farm alone', () => {
    const farmsKey = 'panenpulse_demo_farms_v1';
    localStorage.setItem(farmsKey, '[]');
    enableDemoSession();
    expect(listDemoFarms()).toEqual([]);
    expect(loadFarmPlotLayout(DEMO_DEFAULT_FARM_ID).slots).toEqual({});
    localStorage.setItem(farmsKey, JSON.stringify([{ id: DEMO_DEFAULT_FARM_ID }]));
    enableDemoSession();
    expect(Object.keys(loadFarmPlotLayout(DEMO_DEFAULT_FARM_ID).slots)).toHaveLength(13);
  });
  it('prioritizes planted neighbors only and excludes postponed visits without counting them', () => {
    const plan = roundPlan(
      fixture([0, 1, 2, 3, 8]),
      [{ ...visit, label: 'B1-2', outcome: 'later' }, visit],
      day,
      2
    );
    expect(plan.done).toHaveLength(1);
    expect(plan.route.map((p) => p.index)).toEqual([2]);
    expect(plan.route[0]?.reason).toContain('B1-1');
  });
  it('separates planting cycles even when the same location is reused on the same day', () => {
    const layout = fixture([0]);
    layout.slots[0]!.cycleId = 'B';
    saveFarmPlotLayout(layout);
    const plan = roundPlan(loadFarmPlotLayout(layout.farmId), [visit], day, 4);
    expect(plan.route[0]?.last).toBeUndefined();
    expect(plan.done).toHaveLength(0);
  });
  it('retains bed and hole labels after expansion and rejects removal of occupied areas', () => {
    const layout = fixture([0, 9]);
    expect(remapBeds(layout, 1, 4)).toBeNull();
    const resized = remapBeds(layout, 2, 6)!;
    expect(resized[13]?.cycleId).toBe('A');
    expect(getPlantPlacement(13, 2, 6).label).toBe('B2-2');
  });
  it('starts from the chosen end and never repeats a stop', () => {
    const layout = fixture([0, 8]);
    expect(roundPlan(layout, [], day, 2, false).route[0]?.index).toBe(0);
    expect(roundPlan(layout, [], day, 2, true).route[0]?.index).toBe(8);
    const full = roundPlan(fixture([0, 1, 2, 3, 4, 5, 6, 7, 8]), [], day, 6);
    expect(new Set(full.route.map((p) => p.label)).size).toBe(6);
  });
  it('keeps the archived layout independent of later edits and omits plant notes', () => {
    const farm = fixture([0]);
    farm.slots[0]!.note = 'Private';
    const snapshot = captureLayout(farm);
    farm.slots[0]!.variety = 'cherry';
    expect(snapshot.slots[0]?.variety).toBe('servo');
    expect(snapshot.slots[0]?.note).toBeUndefined();
    localStorage.setItem('log', JSON.stringify([{ ...visit, snapshot }]));
    expect(readVisits('log')[0]?.snapshot?.slots[0]?.cycleId).toBe('A');
  });
  it('rejects malformed entries instead of overwriting the log', () => {
    localStorage.setItem('log', '[null]');
    expect(() => readVisits('log')).toThrow();
    expect(localStorage.getItem('log')).toEqual('[null]');
  });
});
