import { describe, expect, it } from 'vitest';
import {
  ALL_REGIONS_LABEL,
  extractRegionKeyword,
  matchesRegionScope,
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
});
