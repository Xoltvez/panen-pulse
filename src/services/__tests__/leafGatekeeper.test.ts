import { describe, it, expect } from 'vitest';
import { validateLeafImageData } from '@/services/ai/leafGatekeeper';

function makeBuffer(
  width: number,
  height: number,
  painter: (x: number, y: number, noise: number) => [number, number, number]
): Uint8ClampedArray {
  const buf = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const noise = ((x * 17 + y * 31) % 19) - 9;
      const [r, g, b] = painter(x, y, noise);
      buf[idx] = Math.min(255, Math.max(0, r));
      buf[idx + 1] = Math.min(255, Math.max(0, g));
      buf[idx + 2] = Math.min(255, Math.max(0, b));
      buf[idx + 3] = 255;
    }
  }
  return buf;
}

describe('leafGatekeeper Stage-1 validation', () => {
  it('accepts a textured green tomato leaf photo', () => {
    const buf = makeBuffer(224, 224, (x, y, noise) => {
      const dx = x - 112;
      const dy = y - 112;
      const insideLeaf = dx * dx + dy * dy < 72 * 72;
      if (insideLeaf) {
        return [52 + noise, 128 + noise, 48 + noise];
      }
      // Natural textured gray/soil background
      return [145 + noise, 140 + noise, 134 + noise];
    });

    const res = validateLeafImageData(buf, 224, 224);
    expect(res.isLeaf).toBe(true);
    expect(res.metrics.totalFoliageRatio).toBeGreaterThan(0.25);
  });

  it('accepts a blighted tomato leaf with necrotic brown lesions and chlorotic yellow-green halos', () => {
    const buf = makeBuffer(224, 224, (x, y, noise) => {
      const dx = x - 112;
      const dy = y - 112;
      const distSq = dx * dx + dy * dy;
      // Central necrotic brown blight surrounded by chlorotic olive/green lamina
      if (distSq < 34 * 34) {
        return [102 + noise, 74 + noise, 46 + noise];
      }
      if (distSq < 54 * 54) {
        return [154 + noise, 158 + noise, 62 + noise];
      }
      if (distSq < 82 * 82) {
        return [64 + noise, 124 + noise, 52 + noise];
      }
      // Dark humus soil background
      return [48 + noise, 40 + noise, 35 + noise];
    });

    const res = validateLeafImageData(buf, 224, 224);
    expect(res.isLeaf).toBe(true);
    expect(res.metrics.centerFoliageRatio).toBeGreaterThan(0.35);
  });

  it('rejects an indoor seminar room scene (brown chairs, people, red screen, no foliage)', () => {
    const buf = makeBuffer(224, 224, (x, y, noise) => {
      // Bright white ceiling lights & ceiling
      if (y < 60) {
        return [205 + noise, 202 + noise, 198 + noise];
      }
      // Red presentation screen in upper-middle area
      if (y < 120 && x > 45 && x < 180) {
        return [215 + noise, 48 + noise, 44 + noise];
      }
      // Beige/brown seminar chairs and dark clothing
      if ((x + y) % 5 === 0) {
        return [38 + noise, 36 + noise, 40 + noise];
      }
      return [128 + noise, 118 + noise, 98 + noise];
    });

    const res = validateLeafImageData(buf, 224, 224);
    expect(res.isLeaf).toBe(false);
    if (!res.isLeaf) {
      expect(res.code).toBe('no_foliage');
    }
  });

  it('rejects flat uniform digital graphics or app icons even if colored green', () => {
    // Perfectly flat green icon without camera micro-texture
    const buf = makeBuffer(224, 224, (x, y) => {
      if (x > 40 && x < 184 && y > 40 && y < 184) {
        return [38, 152, 74];
      }
      return [255, 255, 255];
    });

    const res = validateLeafImageData(buf, 224, 224);
    expect(res.isLeaf).toBe(false);
    if (!res.isLeaf) {
      expect(res.code).toBe('digital_graphic');
    }
  });

  it('rejects wide outdoor landscape with blue sky and distant non-leaf center', () => {
    const buf = makeBuffer(224, 224, (_x, y, noise) => {
      if (y < 105) {
        // Textured bright blue sky across top 45%
        return [110 + noise, 172 + noise, 232 + noise];
      }
      // Distant brown soil/buildings in center
      return [118 + noise, 102 + noise, 88 + noise];
    });

    const res = validateLeafImageData(buf, 224, 224);
    expect(res.isLeaf).toBe(false);
    if (!res.isLeaf) {
      expect(res.code).toBe('wide_landscape');
    }
  });
});
