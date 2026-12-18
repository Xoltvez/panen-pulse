import { describe, it, expect } from 'vitest';
import { checkImageQuality } from '@/services/ai/preprocessing';
import { formatConfidencePercent } from '@/lib/utils';

describe('preprocessing and utils', () => {
  it('flags low-resolution images cleanly', () => {
    const lowRes = checkImageQuality({
      naturalWidth: 48,
      naturalHeight: 48,
    } as HTMLImageElement);
    expect(lowRes.isValid).toBe(false);
    expect(lowRes.warnings.length).toBeGreaterThan(0);

    const okWarn = checkImageQuality({
      naturalWidth: 96,
      naturalHeight: 96,
    } as HTMLImageElement);
    expect(okWarn.isValid).toBe(true);
    expect(okWarn.warnings.length).toBeGreaterThan(0);

    const good = checkImageQuality({
      naturalWidth: 512,
      naturalHeight: 512,
    } as HTMLImageElement);
    expect(good.isValid).toBe(true);
    expect(good.warnings).toHaveLength(0);
  });

  it('clamps and formats confidence percentages', () => {
    expect(formatConfidencePercent(0.8734)).toBe('87.3%');
    expect(formatConfidencePercent(1.5)).toBe('100.0%');
    expect(formatConfidencePercent(-0.2)).toBe('0.0%');
  });
});
