export interface LeafGateMetrics {
  strictGreenRatio: number;
  chloroticOliveRatio: number;
  totalFoliageRatio: number;
  centerFoliageRatio: number;
  centerCoreFoliageRatio: number;
  topSkyRatio: number;
  flatAdjacentRatio: number;
}

export type LeafRejectionCode =
  | 'no_foliage'
  | 'off_center_background'
  | 'digital_graphic'
  | 'wide_landscape';

export type LeafValidationResult =
  | { isLeaf: true; metrics: LeafGateMetrics }
  | {
      isLeaf: false;
      code: LeafRejectionCode;
      reason: string;
      metrics: LeafGateMetrics;
    };

export class NonLeafImageError extends Error {
  readonly code: LeafRejectionCode;
  readonly metrics: LeafGateMetrics;

  constructor(
    message: string,
    code: LeafRejectionCode,
    metrics: LeafGateMetrics
  ) {
    super(message);
    this.name = 'NonLeafImageError';
    this.code = code;
    this.metrics = metrics;
  }
}

/**
 * Validates whether a 224x224 center-cropped RGBA pixel buffer represents a genuine
 * close-up tomato leaf photo rather than an unrelated scene, person, digital UI, or sky.
 */
export function validateLeafImageData(
  data: Uint8ClampedArray,
  width = 224,
  height = 224
): LeafValidationResult {
  const totalPixels = Math.max(1, width * height);

  const centerMinX = Math.floor(width * 0.16);
  const centerMaxX = Math.ceil(width * 0.84);
  const centerMinY = Math.floor(height * 0.16);
  const centerMaxY = Math.ceil(height * 0.84);

  const coreMinX = Math.floor(width * 0.24);
  const coreMaxX = Math.ceil(width * 0.76);
  const coreMinY = Math.floor(height * 0.24);
  const coreMaxY = Math.ceil(height * 0.76);

  const skyMaxY = Math.floor(height * 0.3);

  let strictGreenCount = 0;
  let chloroticCount = 0;
  let centerFoliageCount = 0;
  let centerTotal = 0;
  let coreFoliageCount = 0;
  let coreTotal = 0;
  let topSkyCount = 0;
  let topTotal = 0;
  let flatAdjCount = 0;
  let adjTotal = 0;

  for (let y = 0; y < height; y++) {
    const inCenterY = y >= centerMinY && y < centerMaxY;
    const inCoreY = y >= coreMinY && y < coreMaxY;
    const inTopSky = y < skyMaxY;

    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const rInt = data[idx] ?? 0;
      const gInt = data[idx + 1] ?? 0;
      const bInt = data[idx + 2] ?? 0;

      const r = rInt / 255;
      const g = gInt / 255;
      const b = bInt / 255;

      const mx = Math.max(r, g, b);
      const mn = Math.min(r, g, b);
      const sat = mx > 0.001 ? (mx - mn) / mx : 0;
      const exg = 2 * g - r - b;

      const isStrictGreen =
        g > r * 1.02 &&
        g > b * 1.14 &&
        exg > 0.055 &&
        sat > 0.13 &&
        mx > 0.07 &&
        mx < 0.97;

      const isChlorotic =
        !isStrictGreen &&
        g >= r * 0.85 &&
        g > b * 1.3 &&
        exg > 0.07 &&
        sat > 0.2 &&
        mx > 0.11 &&
        mx < 0.93;

      const isFoliage = isStrictGreen || isChlorotic;

      if (isStrictGreen) strictGreenCount++;
      if (isChlorotic) chloroticCount++;

      if (inCenterY && x >= centerMinX && x < centerMaxX) {
        centerTotal++;
        if (isFoliage) centerFoliageCount++;
      }

      if (inCoreY && x >= coreMinX && x < coreMaxX) {
        coreTotal++;
        if (isFoliage) coreFoliageCount++;
      }

      if (inTopSky) {
        topTotal++;
        if (b > r * 1.12 && b >= g * 0.96 && mx > 0.5 && sat > 0.14) {
          topSkyCount++;
        }
      }

      if (x > 0) {
        const prevIdx = idx - 4;
        const dr = Math.abs(rInt - (data[prevIdx] ?? 0));
        const dg = Math.abs(gInt - (data[prevIdx + 1] ?? 0));
        const db = Math.abs(bInt - (data[prevIdx + 2] ?? 0));
        adjTotal++;
        if (dr + dg + db <= 2) {
          flatAdjCount++;
        }
      }
    }
  }

  const metrics: LeafGateMetrics = {
    strictGreenRatio: strictGreenCount / totalPixels,
    chloroticOliveRatio: chloroticCount / totalPixels,
    totalFoliageRatio: (strictGreenCount + chloroticCount) / totalPixels,
    centerFoliageRatio: centerFoliageCount / Math.max(1, centerTotal),
    centerCoreFoliageRatio: coreFoliageCount / Math.max(1, coreTotal),
    topSkyRatio: topSkyCount / Math.max(1, topTotal),
    flatAdjacentRatio: flatAdjCount / Math.max(1, adjTotal),
  };

  if (metrics.flatAdjacentRatio > 0.68) {
    return {
      isLeaf: false,
      code: 'digital_graphic',
      reason:
        'Gambar terdeteksi sebagai ilustrasi digital, ikon, atau tangkapan layar, bukan foto kamera daun tomat asli.',
      metrics,
    };
  }

  if (metrics.topSkyRatio > 0.32 && metrics.centerFoliageRatio < 0.3) {
    return {
      isLeaf: false,
      code: 'wide_landscape',
      reason:
        'Gambar tampak seperti foto pemandangan luas atau langit. Ambil foto jarak dekat yang fokus pada satu helai daun tomat.',
      metrics,
    };
  }

  if (
    metrics.strictGreenRatio < 0.022 ||
    (metrics.totalFoliageRatio < 0.07 && metrics.centerFoliageRatio < 0.1)
  ) {
    return {
      isLeaf: false,
      code: 'no_foliage',
      reason:
        'Foto tidak memiliki karakteristik klorofil dan permukaan helai daun tomat (misalnya foto ruangan, manusia, atau benda lain).',
      metrics,
    };
  }

  if (metrics.centerCoreFoliageRatio < 0.05) {
    return {
      isLeaf: false,
      code: 'off_center_background',
      reason:
        'Bagian tengah foto bukan helai daun tomat. Pastikan satu helai daun berada tepat di tengah bingkai kamera.',
      metrics,
    };
  }

  return { isLeaf: true, metrics };
}
