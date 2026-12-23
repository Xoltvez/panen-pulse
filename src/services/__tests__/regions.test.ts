import { describe, expect, it } from 'vitest';
import {
  ALL_REGIONS_LABEL,
  buildRegionalBoundary,
  extractRegionKeyword,
  matchesRegionScope,
  resolveFarmMapPosition,
  resolveRegionCenter,
} from '@/data/regions';

describe('regional Dinas Pertanian scope matching', () => {
  it('extracts normalized regency keyword from Indonesian region labels', () => {
    expect(extractRegionKeyword('Banyumas, Jawa Tengah')).toBe('banyumas');
    expect(extractRegionKeyword('Kabupaten Banyumas, Jawa Tengah')).toBe(
      'banyumas'
    );
    expect(extractRegionKeyword('Kota Batu, Jawa Timur')).toBe('batu');
    expect(extractRegionKeyword(ALL_REGIONS_LABEL)).toBe('');
  });

  it('scopes Banyumas farms exclusively to Dinas Pertanian Banyumas', () => {
    expect(
      matchesRegionScope('Purwokerto, Banyumas, Jawa Tengah', 'Banyumas, Jawa Tengah')
    ).toBe(true);
    expect(
      matchesRegionScope('Lembang, Jawa Barat', 'Banyumas, Jawa Tengah')
    ).toBe(false);
  });

  it('allows global scope (Semua Wilayah or null) to view all regions', () => {
    expect(matchesRegionScope('Banyumas, Jawa Tengah', ALL_REGIONS_LABEL)).toBe(
      true
    );
    expect(matchesRegionScope('Lembang, Jawa Barat', null)).toBe(true);
  });

  it('resolves geographic coordinates for regional 3D map centers and deterministic farm pins', () => {
    const lembang = resolveRegionCenter('Lembang, Jawa Barat');
    expect(lembang.lat).toBeCloseTo(-6.8115, 2);
    expect(lembang.lng).toBeCloseTo(107.6177, 2);

    const banyumas = resolveRegionCenter('Banyumas, Jawa Tengah');
    expect(banyumas.lat).toBeCloseTo(-7.4243, 2);
    expect(banyumas.lng).toBeCloseTo(109.2391, 2);

    const pinA = resolveFarmMapPosition({
      farmId: 'farm-a',
      farmLocation: 'Banyumas, Jawa Tengah',
      regionScope: 'Banyumas, Jawa Tengah',
      index: 0,
      total: 2,
    });
    const pinB = resolveFarmMapPosition({
      farmId: 'farm-b',
      farmLocation: 'Banyumas, Jawa Tengah',
      regionScope: 'Banyumas, Jawa Tengah',
      index: 1,
      total: 2,
    });

    expect(Math.abs(pinA.lat - banyumas.lat)).toBeLessThan(0.05);
    expect(Math.abs(pinA.lng - banyumas.lng)).toBeLessThan(0.05);
    expect(pinA.lat !== pinB.lat || pinA.lng !== pinB.lng).toBe(true);
  });

  it('builds a closed regional boundary polygon & internal sector grid enclosing regional farms', () => {
    const lembangPin = resolveFarmMapPosition({
      farmId: 'demo-farm-lembang-01',
      farmLocation: 'Lembang, Jawa Barat',
      regionScope: 'Lembang, Jawa Barat',
      index: 0,
      total: 1,
    });
    const boundary = buildRegionalBoundary({
      regionScope: 'Lembang, Jawa Barat',
      farms: [lembangPin],
    });

    expect(boundary).not.toBeNull();
    expect(boundary!.ring.length).toBeGreaterThan(10);
    expect(boundary!.ring[0]).toEqual(boundary!.ring[boundary!.ring.length - 1]);
    expect(boundary!.gridLines.length).toBeGreaterThanOrEqual(4);
    expect(lembangPin.lng).toBeGreaterThan(boundary!.bounds[0][0]);
    expect(lembangPin.lng).toBeLessThan(boundary!.bounds[1][0]);
    expect(lembangPin.lat).toBeGreaterThan(boundary!.bounds[0][1]);
    expect(lembangPin.lat).toBeLessThan(boundary!.bounds[1][1]);

    // Global scope has no regional boundary lock
    expect(
      buildRegionalBoundary({ regionScope: ALL_REGIONS_LABEL, farms: [] })
    ).toBeNull();
  });
});
