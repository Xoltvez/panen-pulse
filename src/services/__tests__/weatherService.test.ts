import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  assessEnvironmentalDiseaseRisk,
  clearDeviceCoordsCache,
  fetchBmkgWeatherForCurrentDeviceLocation,
  fetchOpenMeteoWeather,
  fetchWeatherForCurrentDeviceLocation,
  findNearestBmkgRegionWithDistance,
  geocodeLocation,
  resolveBmkgAdm4FromQuery,
} from '@/services/weatherService';

describe('weatherService', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    clearDeviceCoordsCache();
  });

  it('assesses low disease risk in dry moderate conditions', () => {
    const risk = assessEnvironmentalDiseaseRisk(26, 55, 0);
    expect(risk.level).toBe('rendah');
    expect(risk.factors.length).toBe(1);
  });

  it('assesses high disease risk in cool humid weather (Phytophthora range)', () => {
    const risk = assessEnvironmentalDiseaseRisk(19, 88, 2.4);
    expect(risk.level).toBe('tinggi');
    expect(risk.factors.some((f) => f.includes('88%'))).toBe(true);
    expect(risk.factors.some((f) => f.includes('Phytophthora'))).toBe(true);
  });

  it('assesses medium disease risk when warm and moderately humid without heavy rain', () => {
    const risk = assessEnvironmentalDiseaseRisk(27, 78, 0);
    expect(risk.level).toBe('sedang');
  });

  it('maps Open-Meteo response cleanly into WeatherSnapshot', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          current: {
            time: '2026-12-03T10:00',
            temperature_2m: 22.4,
            relative_humidity_2m: 81,
            precipitation: 0,
            wind_speed_10m: 9.5,
            weather_code: 2,
          },
          hourly: {
            time: [new Date(Date.now() + 3600_000).toISOString()],
            temperature_2m: [23.1],
            relative_humidity_2m: [79],
            precipitation: [0],
          },
        }),
      })
    );

    const snap = await fetchOpenMeteoWeather(-6.81, 107.61, 'Lembang');
    expect(snap.locationName).toBe('Lembang');
    expect(snap.current.temperatureC).toBe(22.4);
    expect(snap.current.conditionLabel).toBe('Cerah Berawan');
    expect(snap.current.source).toBe('Open-Meteo');
    // Asia/Jakarta 2026-12-03T10:00 (+07:00) must normalize to UTC 03:00Z so Postgres TIMESTAMPTZ never shifts +7h
    expect(snap.current.observedAt).toBe('2026-12-03T03:00:00.000Z');
    expect(snap.hourlyForecast).toHaveLength(1);
  });

  it('returns geocoded matches and falls back gracefully on short queries', async () => {
    expect(await geocodeLocation('a')).toEqual([]);

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          results: [
            {
              name: 'Batu',
              admin1: 'Jawa Timur',
              country: 'Indonesia',
              latitude: -7.87,
              longitude: 112.52,
            },
          ],
        }),
      })
    );

    const hits = await geocodeLocation('Batu');
    expect(hits).toHaveLength(1);
    expect(hits[0]?.displayName).toBe('Batu, Jawa Timur, Indonesia');
  });

  it('resolves multi-word Indonesian farm locations without commas via city token fallback', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ results: [] }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          results: [
            {
              name: 'Purwokerto',
              admin1: 'Jawa Tengah',
              country: 'Indonesia',
              latitude: -7.4214,
              longitude: 109.2344,
            },
          ],
        }),
      });
    vi.stubGlobal('fetch', fetchMock);

    const hits = await geocodeLocation('Purwokerto Karangklesem');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(hits).toHaveLength(1);
    expect(hits[0]?.displayName).toBe('Purwokerto, Jawa Tengah, Indonesia');
  });

  it('auto-detects current device GPS coordinates and reverse-geocodes city for guests', async () => {
    Object.defineProperty(globalThis.navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: vi.fn((success) =>
          success({
            coords: { latitude: -7.7956, longitude: 110.3695 },
          })
        ),
      },
    });

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          city: 'Yogyakarta',
          principalSubdivision: 'Daerah Istimewa Yogyakarta',
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          current: {
            time: '2026-12-06T14:00',
            temperature_2m: 28.5,
            relative_humidity_2m: 72,
            precipitation: 0,
            wind_speed_10m: 7.2,
            weather_code: 1,
          },
          hourly: {
            time: [],
            temperature_2m: [],
            relative_humidity_2m: [],
            precipitation: [],
          },
        }),
      });
    vi.stubGlobal('fetch', fetchMock);

    const snap = await fetchWeatherForCurrentDeviceLocation();
    expect(snap.locationName).toBe('Yogyakarta, Daerah Istimewa Yogyakarta');
    expect(snap.latitude).toBe(-7.7956);
    expect(snap.longitude).toBe(110.3695);
    expect(snap.current.temperatureC).toBe(28.5);
  });

  it('falls back gracefully to default Open-Meteo weather when GPS permission is denied', async () => {
    Object.defineProperty(globalThis.navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: vi.fn((_success, error) => error()),
      },
    });

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          current: {
            time: '2026-12-06T14:00',
            temperature_2m: 24.8,
            relative_humidity_2m: 61,
            precipitation: 0.15,
            wind_speed_10m: 8.5,
            weather_code: 51,
          },
          hourly: {
            time: [],
            temperature_2m: [],
            relative_humidity_2m: [],
            precipitation: [],
          },
        }),
      })
    );

    const snap = await fetchWeatherForCurrentDeviceLocation();
    expect(snap.locationName).toBe('Lembang, Jawa Barat');
    expect(snap.current.temperatureC).toBe(24.8);
  });

  it('matches Semarang GPS directly to Semarang BMKG station instead of Yogyakarta', () => {
    expect(resolveBmkgAdm4FromQuery('Semarang')).toBe('33.74.01.1001');
    const nearest = findNearestBmkgRegionWithDistance(-6.9932, 110.4203);
    expect(nearest.region.shortLabel).toBe('Semarang');
    expect(nearest.distanceKm).toBeLessThan(5);
  });

  it('falls back to exact reverse-geocoded Open-Meteo weather when GPS is >35km from BMKG presets', async () => {
    Object.defineProperty(globalThis.navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: vi.fn((success) =>
          success({
            coords: { latitude: -0.0263, longitude: 109.3425 }, // Pontianak
          })
        ),
      },
    });

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          city: 'Pontianak',
          principalSubdivision: 'Kalimantan Barat',
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          current: {
            time: '2026-12-26T22:00',
            temperature_2m: 27.1,
            relative_humidity_2m: 84,
            precipitation: 0,
            wind_speed_10m: 5.4,
            weather_code: 2,
          },
          hourly: {
            time: [],
            temperature_2m: [],
            relative_humidity_2m: [],
            precipitation: [],
          },
        }),
      });
    vi.stubGlobal('fetch', fetchMock);

    const snap = await fetchBmkgWeatherForCurrentDeviceLocation();
    expect(snap.locationName).toBe('Pontianak, Kalimantan Barat');
    expect(snap.current.source).toBe('Open-Meteo');
  });

  it('does not hijack distinct registered regencies like Boyolali or Tabanan to neighboring BMKG cities', () => {
    expect(resolveBmkgAdm4FromQuery('Boyolali, Jawa Tengah')).toBeNull();
    expect(resolveBmkgAdm4FromQuery('Tabanan, Bali')).toBeNull();
    expect(resolveBmkgAdm4FromQuery('Banyumas, Jawa Tengah')).toBe('33.02.24.1001');
    expect(resolveBmkgAdm4FromQuery('Semarang, Jawa Tengah')).toBe('33.74.01.1001');
  });
});
