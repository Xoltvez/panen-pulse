import {
  DATA_CACHE_TTL_MS,
  fetchWithCache,
  invalidateCacheByPrefix,
} from '@/lib/dataCache';
import type {
  GeocodedLocation,
  WeatherForecastPoint,
  WeatherSnapshot,
} from '@/types/domain';

const DEFAULT_LAT = Number(import.meta.env.VITE_DEFAULT_LAT ?? -6.8117);
const DEFAULT_LON = Number(import.meta.env.VITE_DEFAULT_LON ?? 107.6175);
const DEFAULT_LOCATION_NAME =
  import.meta.env.VITE_DEFAULT_LOCATION_NAME ?? 'Lembang, Jawa Barat';
export const DEFAULT_BMKG_ADM4 =
  import.meta.env.VITE_DEFAULT_BMKG_ADM4 ?? '32.17.01.2001';

const geocodeCache = new Map<string, GeocodedLocation>();

interface OpenMeteoResponse {
  current?: {
    time: string;
    temperature_2m: number;
    relative_humidity_2m: number;
    precipitation: number;
    wind_speed_10m: number;
    weather_code: number;
  };
  hourly?: {
    time: string[];
    temperature_2m: number[];
    relative_humidity_2m: number[];
    precipitation: number[];
  };
}

interface BmkgCuacaEntry {
  local_datetime?: string;
  utc_datetime?: string;
  t?: number;
  hu?: number;
  ws?: number;
  tp?: number;
  weather_desc?: string;
}

interface BmkgResponse {
  lokasi?: {
    desa?: string;
    kecamatan?: string;
    kotkab?: string;
    provinsi?: string;
    lat?: number;
    lon?: number;
  };
  data?: Array<{
    lokasi?: {
      desa?: string;
      kecamatan?: string;
      kotkab?: string;
      lat?: number;
      lon?: number;
    };
    cuaca?: BmkgCuacaEntry[][];
  }>;
}

function normalizeIsoTimestamp(
  raw: string,
  assumedOffset: string
): string {
  const trimmed = raw.trim();
  if (!trimmed) return new Date().toISOString();

  // Already has explicit timezone suffix (Z or +HH:MM / -HH:MM)
  if (/(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed)) {
    const parsed = new Date(trimmed);
    return Number.isNaN(parsed.getTime())
      ? new Date().toISOString()
      : parsed.toISOString();
  }

  // Bare local datetime like "2026-12-06T23:00" or "2026-12-06 23:00:00"
  const isoLike = trimmed.replace(' ', 'T');
  const withSeconds = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(isoLike)
    ? `${isoLike}:00`
    : isoLike;
  const parsed = new Date(`${withSeconds}${assumedOffset}`);
  return Number.isNaN(parsed.getTime())
    ? new Date().toISOString()
    : parsed.toISOString();
}

function mapWmoCodeToIndonesian(code: number): string {
  if (code === 0) return 'Cerah';
  if (code <= 3) return 'Cerah Berawan';
  if (code === 45 || code === 48) return 'Berkabut';
  if (code >= 51 && code <= 57) return 'Gerimis';
  if (code >= 61 && code <= 67) return 'Hujan';
  if (code >= 80 && code <= 82) return 'Hujan Lokal';
  if (code >= 95) return 'Hujan Petir';
  return 'Berawan';
}

export async function fetchOpenMeteoWeather(
  latitude = DEFAULT_LAT,
  longitude = DEFAULT_LON,
  locationName = DEFAULT_LOCATION_NAME,
  options?: { forceRefresh?: boolean }
): Promise<WeatherSnapshot> {
  const cacheKey = `weather:open-meteo:${latitude.toFixed(3)},${longitude.toFixed(3)}:${locationName}`;
  return fetchWithCache<WeatherSnapshot>(
    cacheKey,
    async () => {
      const url = new URL('https://api.open-meteo.com/v1/forecast');
      url.searchParams.set('latitude', String(latitude));
      url.searchParams.set('longitude', String(longitude));
      url.searchParams.set(
        'current',
        'temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m,weather_code'
      );
      url.searchParams.set(
        'hourly',
        'temperature_2m,relative_humidity_2m,precipitation'
      );
      url.searchParams.set('forecast_days', '2');
      url.searchParams.set('timezone', 'Asia/Jakarta');

      const response = await fetch(url.toString());
      if (!response.ok) {
        throw new Error(`Open-Meteo API gagal (${response.status})`);
      }

      const data = (await response.json()) as OpenMeteoResponse;
      if (!data.current) {
        throw new Error('Data cuaca saat ini tidak tersedia dari Open-Meteo.');
      }

      const hourlyForecast: WeatherForecastPoint[] = [];
      if (data.hourly && data.hourly.time.length > 0) {
        const nowMs = Date.now();
        for (
          let i = 0;
          i < data.hourly.time.length && hourlyForecast.length < 24;
          i++
        ) {
          const timeStr = data.hourly.time[i];
          if (!timeStr) continue;
          const normalizedTime = normalizeIsoTimestamp(timeStr, '+07:00');
          if (new Date(normalizedTime).getTime() >= nowMs - 3600_000) {
            hourlyForecast.push({
              time: normalizedTime,
              temperatureC: data.hourly.temperature_2m[i] ?? 0,
              relativeHumidity: data.hourly.relative_humidity_2m[i] ?? 0,
              precipitationMm: data.hourly.precipitation[i] ?? 0,
              dataType: 'forecast',
            });
          }
        }
      }

      return {
        locationName,
        latitude,
        longitude,
        current: {
          temperatureC: data.current.temperature_2m,
          relativeHumidity: data.current.relative_humidity_2m,
          precipitationMm: data.current.precipitation,
          windSpeedKmh: data.current.wind_speed_10m,
          conditionLabel: mapWmoCodeToIndonesian(data.current.weather_code),
          observedAt: normalizeIsoTimestamp(data.current.time, '+07:00'),
          source: 'Open-Meteo',
          dataType: 'current_observation',
        },
        hourlyForecast,
        fetchedAt: new Date().toISOString(),
      };
    },
    { ttlMs: DATA_CACHE_TTL_MS, force: options?.forceRefresh }
  );
}

export interface BmkgPresetRegion {
  adm4: string;
  label: string;
  shortLabel: string;
  keywords: string[];
  lat: number;
  lon: number;
}

export const BMKG_PRESET_REGIONS: BmkgPresetRegion[] = [
  {
    adm4: '32.17.01.2001',
    label: 'Pagerwangi, Lembang, Bandung Barat',
    shortLabel: 'Lembang',
    keywords: ['lembang', 'pagerwangi', 'bandung barat'],
    lat: -6.8379,
    lon: 107.6249,
  },
  {
    adm4: '35.79.01.1001',
    label: 'Temas, Batu, Kota Batu',
    shortLabel: 'Batu',
    keywords: ['batu', 'temas', 'kota batu'],
    lat: -7.8712,
    lon: 112.5276,
  },
  {
    adm4: '32.05.01.1001',
    label: 'Kota Kulon, Garut Kota, Garut',
    shortLabel: 'Garut',
    keywords: ['garut', 'kota kulon', 'garut kota'],
    lat: -7.2161,
    lon: 107.9087,
  },
  {
    adm4: '12.06.02.2001',
    label: 'Daulu, Berastagi, Karo',
    shortLabel: 'Berastagi',
    keywords: ['berastagi', 'brastagi', 'daulu', 'karo'],
    lat: 3.1904,
    lon: 98.5089,
  },
  {
    adm4: '32.73.01.1001',
    label: 'Sukarasa, Sukasari, Kota Bandung',
    shortLabel: 'Bandung',
    keywords: ['bandung', 'sukasari', 'sukarasa'],
    lat: -6.8673,
    lon: 107.5877,
  },
  {
    adm4: '32.71.01.1001',
    label: 'Batu Tulis, Bogor Selatan, Kota Bogor',
    shortLabel: 'Bogor',
    keywords: ['bogor', 'batu tulis'],
    lat: -6.6251,
    lon: 106.8091,
  },
  {
    adm4: '35.73.01.1001',
    label: 'Balearjosari, Blimbing, Kota Malang',
    shortLabel: 'Malang',
    keywords: ['malang', 'blimbing'],
    lat: -7.9308,
    lon: 112.6584,
  },
  {
    adm4: '34.71.01.1001',
    label: 'Kricak, Tegalrejo, Kota Yogyakarta',
    shortLabel: 'Yogyakarta',
    keywords: ['yogyakarta', 'jogja', 'yogya', 'tegalrejo'],
    lat: -7.7775,
    lon: 110.3596,
  },
  {
    adm4: '31.71.01.1001',
    label: 'Gambir, Jakarta Pusat, DKI Jakarta',
    shortLabel: 'Jakarta',
    keywords: ['jakarta', 'gambir', 'jakarta pusat'],
    lat: -6.1751,
    lon: 106.8272,
  },
  {
    adm4: '33.74.01.1001',
    label: 'Miroto, Semarang Tengah, Kota Semarang',
    shortLabel: 'Semarang',
    keywords: ['semarang', 'miroto', 'semarang tengah', 'ungaran', 'tembalang', 'banyumanik', 'pedurungan'],
    lat: -6.9837,
    lon: 110.4187,
  },
  {
    adm4: '33.02.24.1001',
    label: 'Karangklesem, Purwokerto Selatan, Banyumas',
    shortLabel: 'Purwokerto',
    keywords: ['purwokerto', 'banyumas', 'karangklesem', 'baturraden'],
    lat: -7.4546,
    lon: 109.2398,
  },
  {
    adm4: '33.72.01.1001',
    label: 'Pajang, Laweyan, Kota Surakarta',
    shortLabel: 'Solo',
    keywords: ['solo', 'surakarta', 'laweyan'],
    lat: -7.5671,
    lon: 110.7863,
  },
  {
    adm4: '33.08.16.2001',
    label: 'Pakis, Pakis, Magelang',
    shortLabel: 'Magelang',
    keywords: ['magelang', 'pakis', 'kopeng'],
    lat: -7.4506,
    lon: 110.3422,
  },
  {
    adm4: '33.07.12.2001',
    label: 'Lengkong, Garung, Wonosobo',
    shortLabel: 'Wonosobo',
    keywords: ['wonosobo', 'dieng', 'garung'],
    lat: -7.3073,
    lon: 109.9645,
  },
  {
    adm4: '35.78.01.1001',
    label: 'Karang Pilang, Kota Surabaya',
    shortLabel: 'Surabaya',
    keywords: ['surabaya'],
    lat: -7.3406,
    lon: 112.6899,
  },
  {
    adm4: '51.71.01.1001',
    label: 'Serangan, Denpasar Selatan, Bali',
    shortLabel: 'Denpasar',
    keywords: ['denpasar', 'serangan'],
    lat: -8.7363,
    lon: 115.2321,
  },
  {
    adm4: '73.71.01.1001',
    label: 'Bontorannu, Mariso, Kota Makassar',
    shortLabel: 'Makassar',
    keywords: ['makassar'],
    lat: -5.1622,
    lon: 119.4043,
  },
  {
    adm4: '12.71.01.1001',
    label: 'Pasar Baru, Medan Kota, Kota Medan',
    shortLabel: 'Medan',
    keywords: ['medan'],
    lat: 3.584,
    lon: 98.6847,
  },
  {
    adm4: '16.71.01.1001',
    label: '35 Ilir, Ilir Barat II, Kota Palembang',
    shortLabel: 'Palembang',
    keywords: ['palembang'],
    lat: -3.008,
    lon: 104.7436,
  },
];

const BMKG_NEAREST_MAX_KM = 35;

export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function resolveBmkgAdm4FromQuery(query: string): string | null {
  const trimmed = query.trim();
  if (/^\d{2}\.\d{2}\.\d{2}\.\d{4}$/.test(trimmed)) return trimmed;
  const lower = trimmed.toLowerCase();
  const match = BMKG_PRESET_REGIONS.find(
    (r) =>
      r.shortLabel.toLowerCase() === lower ||
      r.keywords.some((kw) => lower.includes(kw))
  );
  return match?.adm4 ?? null;
}

export function findNearestBmkgRegionWithDistance(
  lat: number,
  lon: number
): { region: BmkgPresetRegion; distanceKm: number } {
  let best = BMKG_PRESET_REGIONS[0]!;
  let bestDistKm = Number.POSITIVE_INFINITY;
  for (const region of BMKG_PRESET_REGIONS) {
    const distKm = haversineDistanceKm(lat, lon, region.lat, region.lon);
    if (distKm < bestDistKm) {
      bestDistKm = distKm;
      best = region;
    }
  }
  return { region: best, distanceKm: bestDistKm };
}

export function findNearestBmkgRegion(lat: number, lon: number): BmkgPresetRegion {
  return findNearestBmkgRegionWithDistance(lat, lon).region;
}

export async function fetchBmkgWeather(
  adm4Code = DEFAULT_BMKG_ADM4,
  options?: { forceRefresh?: boolean }
): Promise<WeatherSnapshot> {
  const cleanCode = adm4Code.trim();
  if (!/^\d{2}\.\d{2}\.\d{2}\.\d{4}$/.test(cleanCode)) {
    throw new Error(
      'Format kode wilayah ADM4 BMKG harus seperti 32.17.01.2001 atau pilih wilayah lokal yang tersedia.'
    );
  }

  return fetchWithCache<WeatherSnapshot>(
    `weather:bmkg:${cleanCode}`,
    async () => {
      const response = await fetch(
        `https://www.bmkg.go.id/publik/cuaca/${encodeURIComponent(cleanCode)}`
      );
      if (!response.ok) {
        throw new Error(`BMKG Open Data gagal (${response.status}).`);
      }

      const json = (await response.json()) as BmkgResponse;
      const firstData = json.data?.[0];
      const entries = (firstData?.cuaca ?? []).flat();

      if (entries.length === 0) {
        throw new Error(
          'Respons BMKG tidak memiliki data prakiraan yang valid.'
        );
      }

      const normalizeEntryTime = (e: BmkgCuacaEntry): string => {
        if (e.utc_datetime) return normalizeIsoTimestamp(e.utc_datetime, 'Z');
        if (e.local_datetime) return normalizeIsoTimestamp(e.local_datetime, '+07:00');
        return new Date().toISOString();
      };

      const nowMs = Date.now();
      let closestIdx = 0;
      let minDiff = Number.POSITIVE_INFINITY;
      entries.forEach((entry, idx) => {
        const ts = new Date(normalizeEntryTime(entry)).getTime();
        const diff = Math.abs(ts - nowMs);
        if (diff < minDiff) {
          minDiff = diff;
          closestIdx = idx;
        }
      });

      const currentEntry = entries[closestIdx] ?? entries[0];
      if (!currentEntry || typeof currentEntry.t !== 'number') {
        throw new Error(
          'Respons BMKG tidak memiliki suhu udara yang valid.'
        );
      }

      const loc = firstData?.lokasi ?? json.lokasi;
      const locationParts = [loc?.desa, loc?.kecamatan, loc?.kotkab].filter(
        Boolean
      );
      const locationName =
        locationParts.length > 0
          ? locationParts.join(', ')
          : `ADM4 ${cleanCode}`;

      const upcomingEntries = entries.slice(closestIdx, closestIdx + 12);
      const hourlyForecast: WeatherForecastPoint[] = upcomingEntries.map((e) => ({
        time: normalizeEntryTime(e),
        temperatureC: e.t ?? 0,
        relativeHumidity: e.hu ?? 0,
        precipitationMm: e.tp ?? 0,
        dataType: 'forecast',
      }));

      return {
        locationName,
        latitude: loc?.lat ?? DEFAULT_LAT,
        longitude: loc?.lon ?? DEFAULT_LON,
        current: {
          temperatureC: currentEntry.t,
          relativeHumidity: currentEntry.hu ?? 0,
          precipitationMm: currentEntry.tp ?? 0,
          windSpeedKmh: currentEntry.ws ?? 0,
          conditionLabel: currentEntry.weather_desc ?? 'Prakiraan BMKG',
          observedAt: normalizeEntryTime(currentEntry),
          source: 'BMKG Open Data',
          dataType: 'current_observation',
        },
        hourlyForecast,
        fetchedAt: new Date().toISOString(),
      };
    },
    { ttlMs: DATA_CACHE_TTL_MS, force: options?.forceRefresh }
  );
}

export interface AgronomicRiskAssessment {
  level: 'rendah' | 'sedang' | 'tinggi';
  summary: string;
  factors: string[];
}

export function assessEnvironmentalDiseaseRisk(
  tempC: number,
  humidity: number,
  precipitationMm: number
): AgronomicRiskAssessment {
  const factors: string[] = [];

  if (humidity >= 85) {
    factors.push(
      `Kelembapan tinggi (${humidity}%) mendukung perkembangan spora jamur (Late Blight / Leaf Mold).`
    );
  } else if (humidity >= 75) {
    factors.push(
      `Kelembapan cukup lembap (${humidity}%), perlu pemantauan sirkulasi udara tajuk.`
    );
  }

  if (tempC >= 15 && tempC <= 23 && humidity >= 80) {
    factors.push(
      `Suhu sejuk (${tempC}°C) dengan kelembapan tinggi merupakan kondisi rentan untuk Phytophthora infestans.`
    );
  } else if (tempC >= 24 && tempC <= 30 && humidity >= 75) {
    factors.push(
      `Suhu hangat (${tempC}°C) dan lembap berpotensi memicu Early Blight atau Target Spot.`
    );
  }

  if (precipitationMm > 0) {
    factors.push(
      `Terdapat curah hujan (${precipitationMm} mm) yang dapat memercikkan spora dari tanah ke daun bawah.`
    );
  }

  if (factors.length === 0) {
    return {
      level: 'rendah',
      summary:
        'Kondisi cuaca saat ini relatif kurang mendukung perkembangan cepat penyakit jamur daun.',
      factors: [
        `Suhu ${tempC}°C dan kelembapan ${humidity}% berada pada rentang yang lebih stabil.`,
      ],
    };
  }

  return {
    level:
      humidity >= 85 || (precipitationMm > 1 && humidity >= 75)
        ? 'tinggi'
        : 'sedang',
    summary:
      'Indikator lingkungan menunjukkan kewaspadaan penyakit daun. Data cuaca bukan diagnosis pasti · periksa kondisi daun secara langsung.',
    factors,
  };
}

interface OpenMeteoGeocodeResponse {
  results?: Array<{
    name: string;
    admin1?: string;
    country?: string;
    latitude: number;
    longitude: number;
  }>;
}

const ADMIN_STOP_WORDS = new Set([
  'kec',
  'kecamatan',
  'kab',
  'kabupaten',
  'kota',
  'desa',
  'kel',
  'kelurahan',
  'jl',
  'jalan',
  'blok',
  'petak',
]);

function prioritizeIndonesiaResults(
  items: GeocodedLocation[]
): GeocodedLocation[] {
  return [...items].sort((a, b) => {
    const aId = a.country?.toLowerCase() === 'indonesia' ? 0 : 1;
    const bId = b.country?.toLowerCase() === 'indonesia' ? 0 : 1;
    return aId - bId;
  });
}

export async function geocodeLocation(
  query: string
): Promise<GeocodedLocation[]> {
  const cleaned = query.trim();
  if (cleaned.length < 2) return [];

  const cached = geocodeCache.get(cleaned.toLowerCase());
  if (cached) return [cached];

  const runSearch = async (term: string): Promise<GeocodedLocation[]> => {
    const url = new URL('https://geocoding-api.open-meteo.com/v1/search');
    url.searchParams.set('name', term);
    url.searchParams.set('count', '5');
    url.searchParams.set('language', 'id');
    url.searchParams.set('format', 'json');

    const res = await fetch(url.toString());
    if (!res.ok) return [];
    const data = (await res.json()) as OpenMeteoGeocodeResponse;
    return prioritizeIndonesiaResults(
      (data.results ?? []).map((r) => ({
        name: r.name,
        admin1: r.admin1,
        country: r.country,
        latitude: r.latitude,
        longitude: r.longitude,
        displayName: [r.name, r.admin1, r.country].filter(Boolean).join(', '),
      }))
    );
  };

  let results = await runSearch(cleaned);
  if (results.length === 0) {
    const candidates: string[] = [];
    const seen = new Set<string>([cleaned.toLowerCase()]);

    const addCandidate = (term: string) => {
      const normalized = term.trim();
      const key = normalized.toLowerCase();
      if (normalized.length < 2 || seen.has(key)) return;
      seen.add(key);
      candidates.push(normalized);
    };

    cleaned.split(',').forEach((seg) => addCandidate(seg));
    cleaned
      .split(/[\s,/-]+/)
      .filter((tok) => tok.length >= 3 && !ADMIN_STOP_WORDS.has(tok.toLowerCase()))
      .forEach((tok) => addCandidate(tok));

    for (const term of candidates) {
      const candidateResults = await runSearch(term);
      if (candidateResults.length > 0) {
        results = candidateResults;
        break;
      }
    }
  }

  if (results[0]) {
    geocodeCache.set(cleaned.toLowerCase(), results[0]);
  }
  return results;
}

export async function fetchWeatherForLocationName(
  locationName: string
): Promise<WeatherSnapshot> {
  const cleaned = locationName.trim();
  if (!cleaned) {
    return fetchOpenMeteoWeather();
  }

  const matches = await geocodeLocation(cleaned);
  const preferred =
    matches.find((m) => m.country?.toLowerCase() === 'indonesia') ?? matches[0];

  if (!preferred) {
    return fetchOpenMeteoWeather(DEFAULT_LAT, DEFAULT_LON, `${cleaned} (Koordinat Default)`);
  }

  return fetchOpenMeteoWeather(
    preferred.latitude,
    preferred.longitude,
    preferred.displayName
  );
}

let cachedDeviceCoords: { lat: number; lon: number; label: string } | null = null;

export function clearDeviceCoordsCache(): void {
  cachedDeviceCoords = null;
  invalidateCacheByPrefix('weather:');
}

interface BigDataCloudReverseResponse {
  city?: string;
  locality?: string;
  principalSubdivision?: string;
}

export async function reverseGeocodeCoordinates(
  lat: number,
  lon: number
): Promise<string> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 2500);
  try {
    const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=id`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return 'Lokasi Saat Ini';
    const data = (await res.json()) as BigDataCloudReverseResponse;
    const area = data.city || data.locality;
    const parts = [area, data.principalSubdivision].filter(Boolean);
    return parts.length > 0 ? parts.join(', ') : 'Lokasi Saat Ini';
  } catch {
    return 'Lokasi Saat Ini';
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function fetchWeatherForCurrentDeviceLocation(options?: {
  forceRefresh?: boolean;
}): Promise<WeatherSnapshot> {
  if (cachedDeviceCoords && !options?.forceRefresh) {
    return fetchOpenMeteoWeather(
      cachedDeviceCoords.lat,
      cachedDeviceCoords.lon,
      cachedDeviceCoords.label
    );
  }

  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return fetchOpenMeteoWeather();
  }

  const coords = await new Promise<{ lat: number; lon: number } | null>(
    (resolve) => {
      navigator.geolocation.getCurrentPosition(
        (pos) =>
          resolve({
            lat: Number(pos.coords.latitude.toFixed(4)),
            lon: Number(pos.coords.longitude.toFixed(4)),
          }),
        () => resolve(null),
        { enableHighAccuracy: false, timeout: 6000, maximumAge: 300_000 }
      );
    }
  );

  if (!coords) {
    return fetchOpenMeteoWeather();
  }

  const label = await reverseGeocodeCoordinates(coords.lat, coords.lon);
  cachedDeviceCoords = { lat: coords.lat, lon: coords.lon, label };
  return fetchOpenMeteoWeather(coords.lat, coords.lon, label, {
    forceRefresh: options?.forceRefresh,
  });
}

/**
 * Fetches weather matching a location name or ADM4 code:
 * - Uses official BMKG Open Data when an ADM4 code or covered Indonesian city matches.
 * - Seamlessly falls back to exact geocoded Open-Meteo coordinates for any other town/kecamatan.
 */
export async function fetchBmkgWeatherForLocationName(
  locationName?: string,
  options?: { forceRefresh?: boolean }
): Promise<WeatherSnapshot> {
  const cleaned = locationName?.trim() ?? '';
  if (!cleaned) {
    return fetchBmkgWeather(DEFAULT_BMKG_ADM4, options);
  }
  const adm4 = resolveBmkgAdm4FromQuery(cleaned);
  if (adm4) {
    try {
      return await fetchBmkgWeather(adm4, options);
    } catch {
      return fetchWeatherForLocationName(cleaned);
    }
  }
  return fetchWeatherForLocationName(cleaned);
}

/**
 * Fetches live weather for the user's current GPS coordinates:
 * - Uses official BMKG Open Data when within 35 km of a verified Indonesian BMKG station.
 * - Uses exact GPS coordinates + reverse-geocoded city via Open-Meteo for any other region,
 *   never snapping the user ~100 km away to an unrelated city.
 */
async function detectApproximateIpLocation(): Promise<string | null> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 2500);
  try {
    const res = await fetch(
      'https://api.bigdatacloud.net/data/reverse-geocode-client?localityLanguage=id',
      { signal: controller.signal }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as BigDataCloudReverseResponse;
    const area = data.city || data.locality;
    const parts = [area, data.principalSubdivision].filter(Boolean);
    return parts.length > 0 ? parts.join(', ') : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function fetchBmkgWeatherForCurrentDeviceLocation(options?: {
  forceRefresh?: boolean;
}): Promise<WeatherSnapshot> {
  const resolveForCoords = async (
    lat: number,
    lon: number,
    existingLabel?: string
  ): Promise<WeatherSnapshot> => {
    const { region, distanceKm } = findNearestBmkgRegionWithDistance(lat, lon);
    if (distanceKm <= BMKG_NEAREST_MAX_KM) {
      try {
        const bmkgSnap = await fetchBmkgWeather(region.adm4, options);
        cachedDeviceCoords = { lat, lon, label: bmkgSnap.locationName };
        return bmkgSnap;
      } catch {
        // Fall through to exact-coordinate Open-Meteo
      }
    }
    const label =
      existingLabel || (await reverseGeocodeCoordinates(lat, lon));
    cachedDeviceCoords = { lat, lon, label };
    return fetchOpenMeteoWeather(lat, lon, label, {
      forceRefresh: options?.forceRefresh,
    });
  };

  if (cachedDeviceCoords && !options?.forceRefresh) {
    return resolveForCoords(
      cachedDeviceCoords.lat,
      cachedDeviceCoords.lon,
      cachedDeviceCoords.label
    );
  }

  const resolveWithoutGps = async (): Promise<WeatherSnapshot> => {
    const ipLocation = await detectApproximateIpLocation();
    if (ipLocation) {
      try {
        return await fetchBmkgWeatherForLocationName(ipLocation, options);
      } catch {
        // Fall through to default BMKG station
      }
    }
    return fetchBmkgWeather(DEFAULT_BMKG_ADM4, options);
  };

  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return resolveWithoutGps();
  }

  const coords = await new Promise<{ lat: number; lon: number } | null>(
    (resolve) => {
      navigator.geolocation.getCurrentPosition(
        (pos) =>
          resolve({
            lat: Number(pos.coords.latitude.toFixed(4)),
            lon: Number(pos.coords.longitude.toFixed(4)),
          }),
        () => resolve(null),
        { enableHighAccuracy: true, timeout: 7000, maximumAge: 120_000 }
      );
    }
  );

  if (!coords) {
    return resolveWithoutGps();
  }

  return resolveForCoords(coords.lat, coords.lon);
}
