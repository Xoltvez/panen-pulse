import { useCallback, useEffect, useState } from 'react';
import {
  RefreshCw,
  MapPin,
  Search,
  Save,
  Trash2,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { AppShell } from '@/components/layout/AppShell';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Alert } from '@/components/ui/Alert';
import { Skeleton } from '@/components/ui/Skeleton';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { SelectDropdown } from '@/components/ui/SelectDropdown';
import { WeatherIllustration } from '@/components/ui/WeatherIllustration';
import { MetricIllustration } from '@/components/ui/MetricIllustration';
import { useAuth } from '@/hooks/useAuth';
import { listFarms } from '@/services/farmService';
import {
  deleteWeatherRecord,
  listWeatherRecords,
  saveWeatherRecord,
} from '@/services/profileService';
import {
  assessEnvironmentalDiseaseRisk,
  DEFAULT_BMKG_ADM4,
  fetchBmkgWeather,
  fetchOpenMeteoWeather,
  fetchWeatherForCurrentDeviceLocation,
  fetchWeatherForLocationName,
  reverseGeocodeCoordinates,
} from '@/services/weatherService';
import type { Farm, WeatherRecord, WeatherSnapshot } from '@/types/domain';
import { formatIndonesianDate } from '@/lib/utils';
import { loadUserPreferences } from '@/services/userPreferences';

type WeatherProviderMode = 'open-meteo' | 'bmkg';

export function WeatherPage() {
  const { user, isConfigured } = useAuth();
  const [provider, setProvider] = useState<WeatherProviderMode>(
    () => loadUserPreferences().weatherProvider
  );
  const [adm4Input, setAdm4Input] = useState(DEFAULT_BMKG_ADM4);
  const [locationQuery, setLocationQuery] = useState('');
  const [farms, setFarms] = useState<Farm[]>([]);
  const [selectedFarmId, setSelectedFarmId] = useState<string>('');
  const [weather, setWeather] = useState<WeatherSnapshot | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [savedLogs, setSavedLogs] = useState<WeatherRecord[]>([]);
  const [isSavingLog, setIsSavingLog] = useState(false);
  const [logMessage, setLogMessage] = useState<string | null>(null);
  const [logToDelete, setLogToDelete] = useState<WeatherRecord | null>(null);
  const [isDeletingLog, setIsDeletingLog] = useState(false);

  const loadWeatherLogs = useCallback(async () => {
    if (!user || !isConfigured) {
      setSavedLogs([]);
      return;
    }
    try {
      const logs = await listWeatherRecords(8, selectedFarmId || undefined);
      setSavedLogs(logs);
    } catch {
      // Ignore silent fetch errors
    }
  }, [user, isConfigured, selectedFarmId]);

  useEffect(() => {
    if (!user || !isConfigured) return;
    listFarms()
      .then((list) => setFarms(list))
      .catch(() => {});
  }, [user, isConfigured]);

  useEffect(() => {
    loadWeatherLogs();
  }, [loadWeatherLogs]);

  const loadOpenMeteo = (lat?: number, lon?: number, name?: string) => {
    setIsLoading(true);
    setError(null);
    fetchOpenMeteoWeather(lat, lon, name)
      .then((res) => setWeather(res))
      .catch((err) =>
        setError(
          err instanceof Error ? err.message : 'Gagal mengambil data Open-Meteo.'
        )
      )
      .finally(() => setIsLoading(false));
  };

  const loadBmkg = async (code: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetchBmkgWeather(code);
      setWeather(res);
    } catch (err) {
      setError(
        err instanceof Error
          ? `${err.message} Beralih sementara ke Open-Meteo agar data tetap akurat.`
          : 'Gagal memuat BMKG Open Data.'
      );
      try {
        const fallback = await fetchOpenMeteoWeather();
        setWeather(fallback);
      } catch {
        // Leave existing error
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setError(null);
    fetchWeatherForCurrentDeviceLocation()
      .then((res) => {
        if (active) setWeather(res);
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'Gagal mengambil data cuaca lokasi saat ini.'
          );
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleUseGps = () => {
    setProvider('open-meteo');
    if (!navigator.geolocation) {
      setError('Perangkat tidak mendukung geolokasi browser.');
      return;
    }
    setIsLoading(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(4));
        const lon = Number(pos.coords.longitude.toFixed(4));
        const label = await reverseGeocodeCoordinates(lat, lon);
        loadOpenMeteo(lat, lon, label);
      },
      () => {
        setIsLoading(false);
        setError('Izin lokasi ditolak. Menampilkan lokasi default.');
      }
    );
  };

  const handleSelectFarm = (farmId: string) => {
    setSelectedFarmId(farmId);
    setLogMessage(null);
    if (!farmId) {
      setProvider('open-meteo');
      loadOpenMeteo();
      return;
    }
    const targetFarm = farms.find((f) => f.id === farmId);
    if (!targetFarm) return;
    setProvider('open-meteo');
    setIsLoading(true);
    setError(null);
    fetchWeatherForLocationName(targetFarm.location)
      .then((res) => setWeather(res))
      .catch((err) =>
        setError(
          err instanceof Error ? err.message : 'Gagal memuat cuaca kebun.'
        )
      )
      .finally(() => setIsLoading(false));
  };

  const handleSearchLocation = () => {
    const q = locationQuery.trim();
    if (!q) return;
    setProvider('open-meteo');
    setIsLoading(true);
    setError(null);
    setLogMessage(null);
    fetchWeatherForLocationName(q)
      .then((res) => setWeather(res))
      .catch((err) =>
        setError(
          err instanceof Error ? err.message : 'Gagal mencari lokasi cuaca.'
        )
      )
      .finally(() => setIsLoading(false));
  };

  const handleSaveSnapshot = async () => {
    if (!weather || !user || !isConfigured) return;
    setIsSavingLog(true);
    setLogMessage(null);
    try {
      await saveWeatherRecord(weather, selectedFarmId || null);
      setLogMessage('Snapshot cuaca berhasil dicatat ke Supabase.');
      await loadWeatherLogs();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal menyimpan catatan cuaca.'
      );
    } finally {
      setIsSavingLog(false);
    }
  };

  const handleConfirmDeleteLog = async () => {
    if (!logToDelete) return;
    setIsDeletingLog(true);
    try {
      await deleteWeatherRecord(logToDelete.id);
      setSavedLogs((prev) =>
        prev.filter((item) => item.id !== logToDelete.id)
      );
      setLogToDelete(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal menghapus catatan cuaca.'
      );
    } finally {
      setIsDeletingLog(false);
    }
  };

  const risk = weather
    ? assessEnvironmentalDiseaseRisk(
        weather.current.temperatureC,
        weather.current.relativeHumidity,
        weather.current.precipitationMm
      )
    : null;

  const chartData =
    weather?.hourlyForecast.slice(0, 12).map((point) => ({
      jam: new Date(point.time).toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
      }),
      suhu: point.temperatureC,
      kelembapan: point.relativeHumidity,
    })) ?? [];

  return (
    <AppShell
      title="Pemantauan Cuaca & Lingkungan"
      subtitle="Data pengamatan saat ini dan prakiraan 12 jam dari Open-Meteo atau BMKG Open Data."
      headerRight={
        <>
          <div className="inline-flex rounded-full border border-[#E6E8E3] bg-white p-1">
            <button
              type="button"
              onClick={() => {
                setProvider('open-meteo');
                loadOpenMeteo();
              }}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                provider === 'open-meteo'
                  ? 'bg-[#18231D] text-white'
                  : 'text-[#718078] hover:text-[#18231D]'
              }`}
            >
              Open-Meteo
            </button>
            <button
              type="button"
              onClick={() => {
                setProvider('bmkg');
                loadBmkg(adm4Input);
              }}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                provider === 'bmkg'
                  ? 'bg-[#18231D] text-white'
                  : 'text-[#718078] hover:text-[#18231D]'
              }`}
            >
              BMKG
            </button>
          </div>

          <Button
            variant="outline"
            size="sm"
            className="h-9 rounded-full bg-white px-4"
            onClick={handleUseGps}
            leftIcon={<MapPin className="h-3.5 w-3.5 text-[#1D9A5C]" />}
          >
            GPS
          </Button>

          <Button
            variant="secondary"
            size="sm"
            className="h-9 rounded-full bg-white border border-[#E6E8E3] px-4"
            onClick={() =>
              provider === 'bmkg' ? loadBmkg(adm4Input) : loadOpenMeteo()
            }
            leftIcon={<RefreshCw className="h-3.5 w-3.5 text-[#2563EB]" />}
          >
            Segarkan
          </Button>
        </>
      }
    >
      {provider === 'open-meteo' && (
        <Card className="mb-4 p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <div className="relative flex-1 min-w-[200px] max-w-sm">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9AA49D]" />
                <input
                  type="search"
                  value={locationQuery}
                  onChange={(e) => setLocationQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSearchLocation();
                  }}
                  placeholder="Cari kota/kecamatan (cth: Batu, Garut, Brastagi)..."
                  className="h-9 w-full rounded-full border border-[#E6E8E3] bg-[#F6F7F4] pl-9 pr-3.5 text-xs text-[#18231D] placeholder:text-[#9AA49D] focus:border-[#174C38] focus:bg-white focus:outline-none"
                />
              </div>
              <Button
                size="sm"
                className="h-9 rounded-full px-4"
                onClick={handleSearchLocation}
              >
                Cari Cuaca
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {farms.length > 0 && (
                <SelectDropdown
                  ariaLabel="Cuaca Kebun Saya"
                  value={selectedFarmId}
                  onChange={handleSelectFarm}
                  options={[
                    { value: '', label: 'Lokasi Default / Pencarian' },
                    ...farms.map((f) => ({
                      value: f.id,
                      label: `Kebun: ${f.name} (${f.location})`,
                    })),
                  ]}
                  triggerClassName="h-9 rounded-full border border-[#E6E8E3] bg-[#F6F7F4] px-3.5 text-xs text-[#18231D]"
                />
              )}

              {user && isConfigured && weather && (
                <Button
                  variant="outline"
                  size="sm"
                  className="h-9 rounded-full bg-white px-4"
                  isLoading={isSavingLog}
                  onClick={handleSaveSnapshot}
                  leftIcon={<Save className="h-3.5 w-3.5 text-[#1D9A5C]" />}
                >
                  Simpan Log Cuaca
                </Button>
              )}
            </div>
          </div>
          {logMessage && (
            <Alert tone="healthy" className="mt-3">
              {logMessage}
            </Alert>
          )}
        </Card>
      )}

      {provider === 'bmkg' && (
        <Card className="mb-4 p-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <label
              htmlFor="adm4-code"
              className="text-xs font-semibold text-[#18231D] shrink-0"
            >
              Kode Wilayah ADM4 BMKG:
            </label>
            <input
              id="adm4-code"
              type="text"
              value={adm4Input}
              onChange={(e) => setAdm4Input(e.target.value)}
              placeholder="Contoh: 32.17.01.2001"
              className="h-9 w-full sm:w-52 rounded-full border border-[#E6E8E3] bg-[#F6F7F4] px-3.5 text-xs text-[#18231D] focus:border-[#174C38] focus:bg-white focus:outline-none"
            />
            <Button
              size="sm"
              className="rounded-full px-4"
              onClick={() => loadBmkg(adm4Input)}
            >
              Muat Wilayah BMKG
            </Button>
          </div>
        </Card>
      )}

      {error && (
        <Alert tone="warning" className="mb-5">
          {error}
        </Alert>
      )}

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-4">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
      ) : (
        weather && (
          <>
            <div className="mb-4 flex flex-wrap items-center gap-2 text-xs text-[#718078]">
              <span className="font-semibold text-[#18231D]">
                {weather.locationName}
              </span>
              <span>·</span>
              <span>Sumber: {weather.current.source}</span>
              <span>·</span>
              <span>
                Observasi: {formatIndonesianDate(weather.current.observedAt)}
              </span>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card tone="green" interactive>
                <div className="flex items-center justify-between text-white/95">
                  <div>
                    <span className="text-xs font-medium text-white/85">Suhu Udara</span>
                    <p className="mt-2 font-display text-3xl font-semibold tabular-nums">
                      {weather.current.temperatureC}°C
                    </p>
                  </div>
                  <WeatherIllustration
                    conditionLabel={weather.current.conditionLabel}
                    size="md"
                  />
                </div>
                <p className="mt-2 text-xs font-medium text-white/90">
                  {weather.current.conditionLabel}
                </p>
              </Card>

              <Card interactive>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="text-xs font-medium text-[#5E6D64]">
                      Kelembapan Relatif
                    </span>
                    <p className="mt-2 font-display text-3xl font-semibold text-[#18231D] tabular-nums">
                      {weather.current.relativeHumidity}%
                    </p>
                    <p className="mt-1.5 text-xs text-[#66766D]">Pengamatan saat ini</p>
                  </div>
                  <MetricIllustration kind="humidity" size="md" />
                </div>
              </Card>

              <Card interactive>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="text-xs font-medium text-[#5E6D64]">
                      Curah Hujan
                    </span>
                    <p className="mt-2 font-display text-3xl font-semibold text-[#18231D] tabular-nums">
                      {weather.current.precipitationMm} mm
                    </p>
                    <p className="mt-1.5 text-xs text-[#66766D]">Presipitasi aktual</p>
                  </div>
                  <MetricIllustration kind="rain" size="md" />
                </div>
              </Card>

              <Card interactive>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="text-xs font-medium text-[#5E6D64]">
                      Kecepatan Angin
                    </span>
                    <p className="mt-2 font-display text-3xl font-semibold text-[#18231D] tabular-nums">
                      {weather.current.windSpeedKmh} km/j
                    </p>
                    <p className="mt-1.5 text-xs text-[#66766D]">Ketinggian 10 m</p>
                  </div>
                  <MetricIllustration kind="wind" size="md" />
                </div>
              </Card>
            </div>

            <div className="mt-4 grid gap-4 lg:grid-cols-12">
              <Card className="min-w-0 lg:col-span-8">
                <CardHeader
                  title="Prakiraan Suhu & Kelembapan (12 Jam)"
                  description="Data prakiraan (forecast) — bukan pembacaan sensor fisik di lahan."
                />
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E6E8E3" />
                      <XAxis dataKey="jam" tick={{ fontSize: 11, fill: '#718078' }} />
                      <YAxis tick={{ fontSize: 11, fill: '#718078' }} />
                      <Tooltip />
                      <Area
                        type="monotone"
                        dataKey="kelembapan"
                        name="Kelembapan (%)"
                        stroke="#2563EB"
                        fill="#2563EB"
                        fillOpacity={0.12}
                      />
                      <Area
                        type="monotone"
                        dataKey="suhu"
                        name="Suhu (°C)"
                        stroke="#1D9A5C"
                        fill="#1D9A5C"
                        fillOpacity={0.16}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              {risk && (
                <Card className="min-w-0 lg:col-span-4">
                  <CardHeader
                    title="Indikator Risiko Lingkungan"
                    description="Analisis aturan suhu & kelembapan."
                  />
                  <Badge
                    tone={
                      risk.level === 'tinggi'
                        ? 'danger'
                        : risk.level === 'sedang'
                          ? 'warning'
                          : 'healthy'
                    }
                  >
                    Risiko {risk.level.toUpperCase()}
                  </Badge>
                  <p className="mt-3 text-xs leading-relaxed text-[#718078]">
                    {risk.summary}
                  </p>
                  <ul className="mt-4 list-disc pl-4 space-y-1.5 text-xs text-[#18231D]">
                    {risk.factors.map((f, idx) => (
                      <li key={idx}>{f}</li>
                    ))}
                  </ul>
                </Card>
              )}
            </div>

            {user && isConfigured && savedLogs.length > 0 && (
              <Card className="mt-4">
                <CardHeader
                  title="Riwayat Snapshot Cuaca Tersimpan"
                  description="Rekaman pengamatan cuaca pribadi yang disimpan ke Supabase."
                />
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                  {savedLogs.map((log) => (
                    <div
                      key={log.id}
                      className="flex flex-col justify-between rounded-2xl border border-[#E6E8E3] bg-[#F6F7F4]/60 p-3.5 text-xs"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-semibold text-[#18231D] truncate">
                            {log.farmName ?? log.locationName}
                          </span>
                          <button
                            type="button"
                            aria-label="Hapus log cuaca"
                            onClick={() => setLogToDelete(log)}
                            className="text-[#9AA49D] hover:text-[#D65B58] cursor-pointer shrink-0"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <p className="mt-1 text-[11px] text-[#718078] truncate">
                          {log.locationName}
                        </p>
                      </div>
                      <div className="mt-3 flex items-baseline justify-between">
                        <span className="font-display text-lg font-semibold text-[#174C38] tabular-nums">
                          {log.temperatureC}°C · {log.relativeHumidity}%
                        </span>
                        <span className="text-[10px] text-[#9AA49D]">
                          {log.source}
                        </span>
                      </div>
                      <p className="mt-1 text-[10px] text-[#9AA49D]">
                        {formatIndonesianDate(log.observedAt)}
                      </p>
                    </div>
                  ))}
                </div>
              </Card>
            )}
          </>
        )
      )}

      <ConfirmDialog
        open={Boolean(logToDelete)}
        onClose={() => setLogToDelete(null)}
        onConfirm={handleConfirmDeleteLog}
        title="Yakin ingin menghapus log cuaca?"
        subtitle="Hapus Snapshot Cuaca"
        description={
          logToDelete ? (
            <>
              Catatan cuaca untuk{' '}
              <strong className="text-[#18231D]">
                {logToDelete.farmName ?? logToDelete.locationName}
              </strong>{' '}
              ({formatIndonesianDate(logToDelete.observedAt)}) akan dihapus
              permanen.
            </>
          ) : undefined
        }
        confirmLabel="Ya, Hapus Log"
        isLoading={isDeletingLog}
      />
    </AppShell>
  );
}
