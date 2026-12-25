export interface IndonesiaRegionOption {
  id: string;
  label: string;
  regency: string;
  province: string;
  lat: number;
  lng: number;
  zoom: number;
}

export const ALL_REGIONS_LABEL = 'Semua Wilayah';

export const INDONESIA_AGRICULTURE_REGIONS: IndonesiaRegionOption[] = [
  {
    id: 'banyumas',
    label: 'Banyumas, Jawa Tengah',
    regency: 'Banyumas',
    province: 'Jawa Tengah',
    lat: -7.4243,
    lng: 109.2391,
    zoom: 12.2,
  },
  {
    id: 'bandung-barat-lembang',
    label: 'Lembang, Jawa Barat',
    regency: 'Lembang',
    province: 'Jawa Barat',
    lat: -6.8115,
    lng: 107.6177,
    zoom: 12.6,
  },
  {
    id: 'garut',
    label: 'Garut, Jawa Barat',
    regency: 'Garut',
    province: 'Jawa Barat',
    lat: -7.2279,
    lng: 107.9087,
    zoom: 12.2,
  },
  {
    id: 'cianjur',
    label: 'Cianjur, Jawa Barat',
    regency: 'Cianjur',
    province: 'Jawa Barat',
    lat: -6.8168,
    lng: 107.1425,
    zoom: 12.2,
  },
  {
    id: 'magelang',
    label: 'Magelang, Jawa Tengah',
    regency: 'Magelang',
    province: 'Jawa Tengah',
    lat: -7.4797,
    lng: 110.2177,
    zoom: 12.2,
  },
  {
    id: 'wonosobo',
    label: 'Wonosobo, Jawa Tengah',
    regency: 'Wonosobo',
    province: 'Jawa Tengah',
    lat: -7.3632,
    lng: 109.9001,
    zoom: 12.3,
  },
  {
    id: 'brebes',
    label: 'Brebes, Jawa Tengah',
    regency: 'Brebes',
    province: 'Jawa Tengah',
    lat: -6.8706,
    lng: 109.0424,
    zoom: 12.1,
  },
  {
    id: 'boyolali',
    label: 'Boyolali, Jawa Tengah',
    regency: 'Boyolali',
    province: 'Jawa Tengah',
    lat: -7.5311,
    lng: 110.5957,
    zoom: 12.2,
  },
  {
    id: 'malang',
    label: 'Malang, Jawa Timur',
    regency: 'Malang',
    province: 'Jawa Timur',
    lat: -7.9666,
    lng: 112.6326,
    zoom: 12.1,
  },
  {
    id: 'batu',
    label: 'Kota Batu, Jawa Timur',
    regency: 'Batu',
    province: 'Jawa Timur',
    lat: -7.8671,
    lng: 112.5239,
    zoom: 12.7,
  },
  {
    id: 'karo',
    label: 'Karo, Sumatera Utara',
    regency: 'Karo',
    province: 'Sumatera Utara',
    lat: 3.1128,
    lng: 98.5008,
    zoom: 12.2,
  },
  {
    id: 'solok',
    label: 'Solok, Sumatera Barat',
    regency: 'Solok',
    province: 'Sumatera Barat',
    lat: -0.7893,
    lng: 100.6571,
    zoom: 12.2,
  },
  {
    id: 'enrekang',
    label: 'Enrekang, Sulawesi Selatan',
    regency: 'Enrekang',
    province: 'Sulawesi Selatan',
    lat: -3.5628,
    lng: 119.7769,
    zoom: 12.2,
  },
  {
    id: 'tabanan',
    label: 'Tabanan, Bali',
    regency: 'Tabanan',
    province: 'Bali',
    lat: -8.5413,
    lng: 115.1252,
    zoom: 12.2,
  },
  {
    id: 'lombok-timur',
    label: 'Lombok Timur, NTB',
    regency: 'Lombok Timur',
    province: 'NTB',
    lat: -8.65,
    lng: 116.5333,
    zoom: 12.1,
  },
];

export interface RegionMapCenter {
  lat: number;
  lng: number;
  zoom: number;
  label: string;
}

const DEFAULT_NATIONAL_CENTER: RegionMapCenter = {
  lat: -7.25,
  lng: 109.6,
  zoom: 7.1,
  label: ALL_REGIONS_LABEL,
};

const EXTRA_CITY_COORDS: Record<string, { lat: number; lng: number; zoom: number }> = {
  bogor: { lat: -6.5971, lng: 106.806, zoom: 12.4 },
  bandung: { lat: -6.9175, lng: 107.6191, zoom: 12.2 },
  purwokerto: { lat: -7.4243, lng: 109.2391, zoom: 12.4 },
  semarang: { lat: -6.9932, lng: 110.4203, zoom: 12.1 },
  yogyakarta: { lat: -7.7956, lng: 110.3695, zoom: 12.2 },
  sleman: { lat: -7.716, lng: 110.3556, zoom: 12.3 },
  temanggung: { lat: -7.3167, lng: 110.175, zoom: 12.3 },
  dieng: { lat: -7.205, lng: 109.9089, zoom: 12.7 },
  kediri: { lat: -7.848, lng: 112.0178, zoom: 12.2 },
  surabaya: { lat: -7.2575, lng: 112.7521, zoom: 12.0 },
  jakarta: { lat: -6.2088, lng: 106.8456, zoom: 11.8 },
  medan: { lat: 3.5952, lng: 98.6722, zoom: 12.0 },
  makassar: { lat: -5.1477, lng: 119.4327, zoom: 12.0 },
  denpasar: { lat: -8.6705, lng: 115.2126, zoom: 12.2 },
};

/**
 * Resolves a realistic geographic center (WGS84) for a region or farm location label.
 */
export function resolveRegionCenter(regionLabel?: string | null): RegionMapCenter {
  const key = extractRegionKeyword(regionLabel);
  if (!key) return DEFAULT_NATIONAL_CENTER;

  const matched = INDONESIA_AGRICULTURE_REGIONS.find(
    (r) =>
      extractRegionKeyword(r.label) === key ||
      r.label.toLowerCase().includes(key) ||
      key.includes(r.regency.toLowerCase())
  );
  if (matched) {
    return {
      lat: matched.lat,
      lng: matched.lng,
      zoom: matched.zoom,
      label: matched.label,
    };
  }

  for (const [cityKey, coords] of Object.entries(EXTRA_CITY_COORDS)) {
    if (key.includes(cityKey) || cityKey.includes(key)) {
      return {
        lat: coords.lat,
        lng: coords.lng,
        zoom: coords.zoom,
        label: regionLabel?.trim() || cityKey,
      };
    }
  }

  return {
    ...DEFAULT_NATIONAL_CENTER,
    label: regionLabel?.trim() || ALL_REGIONS_LABEL,
  };
}

function hashStringDeterministic(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export interface RegionBoundaryData {
  /** Closed [lng, lat][] ring of the regional jurisdiction perimeter */
  ring: Array<[number, number]>;
  /** Bounding box [[minLng, minLat], [maxLng, maxLat]] for camera fit & maxBounds */
  bounds: [[number, number], [number, number]];
  /** Internal petak / sector grid lines clipped cleanly to the boundary */
  gridLines: Array<Array<[number, number]>>;
}

/**
 * Generates a deterministic, realistic administrative jurisdiction boundary polygon
 * and internal agricultural sector grid ("petak wilayah") around a region center,
 * guaranteed to enclose all farm points in that working region.
 */
export function buildRegionalBoundary(params: {
  regionScope: string;
  farms: Array<{ lat: number; lng: number }>;
}): RegionBoundaryData | null {
  const { regionScope, farms } = params;
  if (!extractRegionKeyword(regionScope)) {
    return null;
  }

  const center = resolveRegionCenter(regionScope);
  const key = extractRegionKeyword(regionScope);
  const seed = hashStringDeterministic(key);

  // Base radius (~5-7 km for compact highland districts like Lembang/Batu, ~9-11 km for regencies)
  const isCompactDistrict =
    key.includes('lembang') || key.includes('batu') || key.includes('dieng');
  let radiusLat = isCompactDistrict ? 0.042 : 0.068;
  let radiusLng = isCompactDistrict ? 0.056 : 0.088;

  // Ensure every registered farm in the region stays comfortably inside the boundary
  farms.forEach((f) => {
    const dLat = Math.abs(f.lat - center.lat) * 1.48 + 0.008;
    const dLng = Math.abs(f.lng - center.lng) * 1.48 + 0.01;
    if (dLat > radiusLat) radiusLat = dLat;
    if (dLng > radiusLng) radiusLng = dLng;
  });

  // Build an organic 36-vertex polygon that feels like a real administrative territory border
  const vertices = 36;
  const phase1 = ((seed % 360) * Math.PI) / 180;
  const phase2 = (((seed >> 6) % 360) * Math.PI) / 180;
  const phase3 = (((seed >> 12) % 360) * Math.PI) / 180;

  const ring: Array<[number, number]> = [];
  let minLng = Infinity;
  let maxLng = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;

  for (let i = 0; i < vertices; i += 1) {
    const theta = (i / vertices) * Math.PI * 2;
    const modulation =
      1 +
      0.085 * Math.sin(theta * 2 + phase1) +
      0.06 * Math.cos(theta * 3 + phase2) +
      0.035 * Math.sin(theta * 5 + phase3);
    const lng = center.lng + Math.cos(theta) * radiusLng * modulation;
    const lat = center.lat + Math.sin(theta) * radiusLat * modulation;
    ring.push([lng, lat]);
    if (lng < minLng) minLng = lng;
    if (lng > maxLng) maxLng = lng;
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
  }
  if (ring[0]) {
    ring.push([ring[0][0], ring[0][1]]);
  }

  // Compute subtle internal sector gridlines (3 horizontal + 3 vertical clipped to polygon)
  const gridLines: Array<Array<[number, number]>> = [];
  const sampleGridLevels = [-0.45, 0, 0.45];

  const isPointInRing = (px: number, py: number): boolean => {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const pi = ring[i];
      const pj = ring[j];
      if (!pi || !pj) continue;
      const intersect =
        pi[1] > py !== pj[1] > py &&
        px < ((pj[0] - pi[0]) * (py - pi[1])) / (pj[1] - pi[1] + 1e-12) + pi[0];
      if (intersect) inside = !inside;
    }
    return inside;
  };

  // Horizontal sector lines
  sampleGridLevels.forEach((lvl) => {
    const lat = center.lat + lvl * radiusLat;
    const pts: Array<[number, number]> = [];
    const steps = 40;
    for (let s = 0; s <= steps; s += 1) {
      const lng = minLng + (s / steps) * (maxLng - minLng);
      if (isPointInRing(lng, lat)) pts.push([lng, lat]);
    }
    if (pts.length >= 2) {
      gridLines.push([pts[0]!, pts[pts.length - 1]!]);
    }
  });

  // Vertical sector lines
  sampleGridLevels.forEach((lvl) => {
    const lng = center.lng + lvl * radiusLng;
    const pts: Array<[number, number]> = [];
    const steps = 40;
    for (let s = 0; s <= steps; s += 1) {
      const lat = minLat + (s / steps) * (maxLat - minLat);
      if (isPointInRing(lng, lat)) pts.push([lng, lat]);
    }
    if (pts.length >= 2) {
      gridLines.push([pts[0]!, pts[pts.length - 1]!]);
    }
  });

  return {
    ring,
    bounds: [
      [minLng, minLat],
      [maxLng, maxLat],
    ],
    gridLines,
  };
}

export const INDONESIA_NATIONAL_CENTER: RegionMapCenter = {
  lat: -2.4,
  lng: 117.6,
  zoom: 4.35,
  label: 'Seluruh Indonesia',
};

/**
 * Generates the national Indonesian archipelago jurisdiction perimeter (Sabang to Merauke,
 * Miangas to Rote) with clean geographic sector grid lines for Super Admin 3D mapping.
 */
export function buildNationalIndonesiaBoundary(): RegionBoundaryData {
  // Smooth clockwise archipelago perimeter enclosing Sumatra, Java, Kalimantan, Sulawesi,
  // Bali-Nusa Tenggara, Maluku, and Papua
  const ring: Array<[number, number]> = [
    [94.9, 6.0],
    [104.5, 5.8],
    [118.5, 5.5],
    [127.8, 5.2],
    [141.1, 1.5],
    [141.1, -9.4],
    [134.5, -10.2],
    [123.5, -11.1],
    [114.8, -9.8],
    [105.0, -8.4],
    [95.0, -1.8],
    [94.9, 6.0],
  ];

  const gridLines: Array<Array<[number, number]>> = [
    // Equator & southern latitude bands
    [
      [95.0, 0.0],
      [141.1, 0.0],
    ],
    [
      [98.0, -5.5],
      [141.1, -5.5],
    ],
    // Longitudinal Nusantara bands (WIB / WITA / WIT)
    [
      [105.0, -8.4],
      [105.0, 5.8],
    ],
    [
      [115.0, -9.8],
      [115.0, 5.6],
    ],
    [
      [125.0, -10.9],
      [125.0, 5.3],
    ],
    [
      [135.0, -10.1],
      [135.0, 3.2],
    ],
  ];

  return {
    ring,
    bounds: [
      [94.9, -11.1],
      [141.1, 6.0],
    ],
    gridLines,
  };
}

/**
 * Deterministically places a farm near its matched regency center when GPS coordinates
 * are not stored directly on the farm row, ensuring markers never stack on top of each other.
 */
export function resolveFarmMapPosition(params: {
  farmId: string;
  farmLocation: string;
  regionScope: string;
  index: number;
  total: number;
}): { lat: number; lng: number } {
  const { farmId, farmLocation, regionScope, index, total } = params;
  const farmCenter = resolveRegionCenter(farmLocation || regionScope);
  const hash = hashStringDeterministic(`${farmId}:${farmLocation}`);

  // Spread farms around the regional agricultural hub in a natural ring (~0.8 km to 3.4 km)
  const goldenAngle = index * 2.399963229728653;
  const angleOffset = ((hash % 360) * Math.PI) / 180;
  const angle = total <= 1 ? angleOffset : goldenAngle + (angleOffset % 0.65);

  const ringBase = total <= 1 ? 0.011 : 0.0085 + (index % 4) * 0.0068;
  const jitter = ((hash >> 8) % 100) / 100 * 0.0045;
  const radiusDeg = ringBase + jitter;

  // Slightly wider longitude radius for balanced landscape map composition
  const lat = farmCenter.lat + Math.sin(angle) * radiusDeg * 0.78;
  const lng = farmCenter.lng + Math.cos(angle) * radiusDeg * 1.15;
  return { lat, lng };
}

/**
 * Extracts the core regency/city keyword from a region string like "Banyumas, Jawa Tengah" -> "banyumas".
 */
export function extractRegionKeyword(raw?: string | null): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.toLowerCase() === ALL_REGIONS_LABEL.toLowerCase()) return '';
  const primaryPart = trimmed.split(',')[0]?.trim() ?? trimmed;
  return primaryPart
    .replace(/^(kabupaten|kab\.?|kota|kecamatan|kec\.?)\s+/i, '')
    .trim()
    .toLowerCase();
}

/**
 * Returns true if `candidateLocation` belongs to `scopeRegion`.
 * Empty scope or "Semua Wilayah" matches all locations.
 */
export function matchesRegionScope(
  candidateLocation: string | null | undefined,
  scopeRegion: string | null | undefined
): boolean {
  const scopeKey = extractRegionKeyword(scopeRegion);
  if (!scopeKey) return true;
  const candidate = (candidateLocation ?? '').trim().toLowerCase();
  if (!candidate) return false;
  return candidate.includes(scopeKey) || scopeKey.includes(extractRegionKeyword(candidate));
}
