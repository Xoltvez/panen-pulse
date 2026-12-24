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
];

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

export function findNearestBmkgRegion(lat: number, lon: number): BmkgPresetRegion {
  let best = BMKG_PRESET_REGIONS[0]!;
  let bestDist = Number.POSITIVE_INFINITY;
  for (const region of BMKG_PRESET_REGIONS) {
    const dLat = region.lat - lat;
    const dLon = region.lon - lon;
    const dist = dLat * dLat + dLon * dLon;
    if (dist < bestDist) {
      bestDist = dist;
      best = region;
    }
  }
  return best;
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
 * Fetches official BMKG Open Data weather matching a location name or ADM4 code.
 */
export async function fetchBmkgWeatherForLocationName(
  locationName?: string,
  options?: { forceRefresh?: boolean }
): Promise<WeatherSnapshot> {
  const cleaned = locationName?.trim() ?? '';
  const adm4 = cleaned ? resolveBmkgAdm4FromQuery(cleaned) : null;
  return fetchBmkgWeather(adm4 ?? DEFAULT_BMKG_ADM4, options);
}

/**
 * Fetches official BMKG Open Data weather using device GPS (mapped to nearest BMKG region)
 * or falls back cleanly to DEFAULT_BMKG_ADM4 when GPS is unavailable or denied.
 */
export async function fetchBmkgWeatherForCurrentDeviceLocation(options?: {
  forceRefresh?: boolean;
}): Promise<WeatherSnapshot> {
  if (cachedDeviceCoords && !options?.forceRefresh) {
    const nearest = findNearestBmkgRegion(
      cachedDeviceCoords.lat,
      cachedDeviceCoords.lon
    );
    return fetchBmkgWeather(nearest.adm4);
  }

  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return fetchBmkgWeather(DEFAULT_BMKG_ADM4, options);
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
    return fetchBmkgWeather(DEFAULT_BMKG_ADM4, options);
  }

  const nearest = findNearestBmkgRegion(coords.lat, coords.lon);
  cachedDeviceCoords = {
    lat: coords.lat,
    lon: coords.lon,
    label: nearest.label,
  };
  return fetchBmkgWeather(nearest.adm4, options);
}
