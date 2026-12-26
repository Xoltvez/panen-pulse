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
import { WeatherCardBackdrop } from '@/components/ui/WeatherCardBackdrop';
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
  BMKG_PRESET_REGIONS,
  clearDeviceCoordsCache,
  DEFAULT_BMKG_ADM4,
  fetchBmkgWeather,
  fetchBmkgWeatherForCurrentDeviceLocation,
  fetchBmkgWeatherForLocationName,
  fetchOpenMeteoWeather,
  resolveBmkgAdm4FromQuery,
} from '@/services/weatherService';
import type { Farm, WeatherRecord, WeatherSnapshot } from '@/types/domain';
import { formatIndonesianDate } from '@/lib/utils';

export function WeatherPage() {
  const { user, isConfigured } = useAuth();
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

  const loadBmkg = useCallback(async (code: string, forceRefresh = false) => {
    setIsLoading(true);
    setError(null);
    setAdm4Input(code);
    try {
      const res = await fetchBmkgWeather(code, { forceRefresh });
      setWeather(res);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Gagal memuat data resmi BMKG Open Data.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  const loadByCurrentLocation = useCallback(async (forceRefresh = false) => {
    setIsLoading(true);
    setError(null);
    if (forceRefresh) {
      clearDeviceCoordsCache();
    }
    try {
      const res = await fetchBmkgWeatherForCurrentDeviceLocation({
        forceRefresh,
      });
      setWeather(res);
      const matchedAdm4 = resolveBmkgAdm4FromQuery(res.locationName);
      setAdm4Input(matchedAdm4 ?? '');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Gagal memuat cuaca lokasi Anda.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadByCurrentLocation(false);
  }, [loadByCurrentLocation]);

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setError('Perangkat tidak mendukung geolokasi browser.');
      return;
    }
    setSelectedFarmId('');
    setLocationQuery('');
    void loadByCurrentLocation(true);
  };

  const handleRefresh = () => {
    if (adm4Input) {
      void loadBmkg(adm4Input, true);
      return;
    }
    if (weather) {
      setIsLoading(true);
      setError(null);
      fetchOpenMeteoWeather(
        weather.latitude,
        weather.longitude,
        weather.locationName,
        { forceRefresh: true }
      )
        .then((res) => setWeather(res))
        .catch((err) =>
          setError(
            err instanceof Error ? err.message : 'Gagal menyegarkan data cuaca.'
          )
        )
        .finally(() => setIsLoading(false));
      return;
    }
    void loadByCurrentLocation(true);
  };

  const handleSelectFarm = (farmId: string) => {
    setSelectedFarmId(farmId);
    setLogMessage(null);
    if (!farmId) {
      void loadByCurrentLocation(false);
      return;
    }
    const targetFarm = farms.find((f) => f.id === farmId);
    if (!targetFarm) return;
    setIsLoading(true);
    setError(null);
    fetchBmkgWeatherForLocationName(targetFarm.location)
      .then((res) => {
        setWeather(res);
        setAdm4Input(resolveBmkgAdm4FromQuery(targetFarm.location) ?? '');
      })
      .catch((err) =>
        setError(
          err instanceof Error
            ? err.message
            : `Gagal memuat cuaca untuk wilayah ${targetFarm.location}.`
        )
      )
      .finally(() => setIsLoading(false));
  };

  const handleSearchLocation = () => {
    const q = locationQuery.trim();
    if (!q) return;
    setLogMessage(null);
    setSelectedFarmId('');
    setIsLoading(true);
    setError(null);
    fetchBmkgWeatherForLocationName(q, { forceRefresh: true })
      .then((res) => {
        setWeather(res);
        const matched = resolveBmkgAdm4FromQuery(q) ?? resolveBmkgAdm4FromQuery(res.locationName);
        setAdm4Input(matched ?? '');
      })
      .catch((err) =>
        setError(
          err instanceof Error
            ? err.message
            : `Wilayah "${q}" belum ditemukan. Coba masukkan nama kota/kabupaten lain.`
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
      subtitle="Data resmi BMKG Open Data per wilayah Indonesia (prakiraan tiap 3 jam)."
      headerRight={
        <div className="flex w-full items-center gap-1.5 sm:w-auto sm:gap-2">
          <div className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-[#CBEAD6] bg-[#ECFDF5] px-3.5 text-xs font-semibold text-[#174C38]">
            <span className="h-2 w-2 rounded-full bg-[#1D9A5C]" />
            <span>{weather?.current.source ?? 'BMKG Open Data'}</span>
          </div>

          <Button
            variant="outline"
            size="sm"
            className="h-9 shrink-0 rounded-full bg-white px-3 sm:px-4"
            onClick={handleUseGps}
            leftIcon={<MapPin className="h-3.5 w-3.5 text-[#1D9A5C]" />}
          >
            GPS
          </Button>

          <Button
            variant="secondary"
            size="sm"
            aria-label="Segarkan data cuaca"
            className="h-9 shrink-0 rounded-full bg-white border border-[#E6E8E3] px-2.5 sm:px-4"
            onClick={handleRefresh}
            leftIcon={<RefreshCw className="h-3.5 w-3.5 text-[#2563EB]" />}
          >
            <span className="hidden sm:inline">Segarkan</span>
          </Button>
        </div>
      }
    >
      <Card className="mb-3.5 p-3 sm:mb-4 sm:p-4">
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between lg:gap-3">
          <div className="flex items-center gap-2 flex-1">
            <div className="relative flex-1 min-w-0 max-w-sm">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9AA49D]" />
              <input
                type="search"
                value={locationQuery}
                onChange={(e) => setLocationQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSearchLocation();
                }}
                placeholder="Nama kota atau kode ADM4 BMKG..."
                className="h-9 w-full rounded-full border border-[#E6E8E3] bg-[#F6F7F4] pl-9 pr-3 text-xs text-[#18231D] placeholder:text-[#9AA49D] focus:border-[#174C38] focus:bg-white focus:outline-none"
              />
            </div>
            <Button
              size="sm"
              className="h-9 shrink-0 rounded-full px-3.5 sm:px-4"
              onClick={handleSearchLocation}
            >
              Cari
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <SelectDropdown
              ariaLabel="Pilih Kota BMKG"
              placeholder="Pilih Kota BMKG"
              leftIcon={<MapPin className="h-3.5 w-3.5 text-[#1D9A5C]" />}
              value={
                BMKG_PRESET_REGIONS.some((region) => region.adm4 === adm4Input)
                  ? adm4Input
                  : ''
              }
              onChange={(adm4) => {
                if (!adm4) return;
                setSelectedFarmId('');
                setLocationQuery('');
                setLogMessage(null);
                void loadBmkg(adm4);
              }}
              options={BMKG_PRESET_REGIONS.map((region) => ({
                value: region.adm4,
                label: region.shortLabel,
              }))}
              triggerClassName="h-9 min-w-[155px] rounded-full border border-[#E6E8E3] bg-[#F6F7F4] px-3.5 text-xs font-medium text-[#18231D] hover:border-[#C5D2C3]"
              menuClassName="min-w-[200px]"
            />

            {farms.length > 0 && (
              <SelectDropdown
                ariaLabel="Cuaca Kebun Saya"
                value={selectedFarmId}
                onChange={handleSelectFarm}
                options={[
                  { value: '', label: 'Lokasi GPS Saat Ini' },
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

            <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
              <Card
                tone="green"
                interactive
                className="col-span-3 sm:col-span-2 lg:col-span-1 relative overflow-hidden border-[#2F9E68]/60 p-5 shadow-[0_14px_34px_-10px_rgba(20,83,56,0.42),inset_0_1px_0_rgba(255,255,255,0.3)]"
              >
                <WeatherCardBackdrop
                  conditionLabel={weather.current.conditionLabel}
                  observedAt={weather.current.observedAt}
                />
                <div className="relative z-10 flex items-center justify-between text-white">
                  <div>
                    <span className="text-xs font-medium text-white/90">Suhu Udara</span>
                    <p className="mt-1.5 font-display text-4xl sm:text-3xl font-semibold tabular-nums drop-shadow-[0_2px_8px_rgba(12,38,24,0.28)]">
                      {weather.current.temperatureC}°C
                    </p>
                  </div>
                  <WeatherIllustration
                    conditionLabel={weather.current.conditionLabel}
                    size="lg"
                    className="sm:h-14 sm:w-14 drop-shadow-[0_8px_16px_rgba(0,0,0,0.25)]"
                  />
                </div>
                <p className="relative z-10 mt-2 text-xs font-medium text-white/92">
                  {weather.current.conditionLabel}
                </p>
              </Card>

              <Card interactive className="p-3 text-center sm:p-5 sm:text-left">
                <div className="flex flex-col items-center gap-1.5 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
                  <div className="order-2 sm:order-1 min-w-0">
                    <span className="text-[11px] sm:text-xs font-medium text-[#5E6D64]">
                      <span className="sm:hidden">Lembap</span>
                      <span className="hidden sm:inline">Kelembapan Relatif</span>
                    </span>
                    <p className="mt-0.5 sm:mt-2 font-display text-lg sm:text-3xl font-semibold text-[#18231D] tabular-nums">
                      {weather.current.relativeHumidity}%
                    </p>
                    <p className="mt-1.5 hidden text-xs text-[#66766D] sm:block">Pengamatan saat ini</p>
                  </div>
                  <MetricIllustration kind="humidity" size="sm" className="order-1 sm:order-2 sm:h-12 sm:w-12" />
                </div>
              </Card>

              <Card interactive className="p-3 text-center sm:p-5 sm:text-left">
                <div className="flex flex-col items-center gap-1.5 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
                  <div className="order-2 sm:order-1 min-w-0">
                    <span className="text-[11px] sm:text-xs font-medium text-[#5E6D64]">
                      <span className="sm:hidden">Hujan</span>
                      <span className="hidden sm:inline">Curah Hujan</span>
                    </span>
                    <p className="mt-0.5 sm:mt-2 font-display text-lg sm:text-3xl font-semibold text-[#18231D] tabular-nums whitespace-nowrap">
                      {weather.current.precipitationMm} <span className="text-xs sm:text-xl font-medium">mm</span>
                    </p>
                    <p className="mt-1.5 hidden text-xs text-[#66766D] sm:block">Presipitasi aktual</p>
                  </div>
                  <MetricIllustration kind="rain" size="sm" className="order-1 sm:order-2 sm:h-12 sm:w-12" />
                </div>
              </Card>

              <Card interactive className="p-3 text-center sm:p-5 sm:text-left">
                <div className="flex flex-col items-center gap-1.5 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
                  <div className="order-2 sm:order-1 min-w-0">
                    <span className="text-[11px] sm:text-xs font-medium text-[#5E6D64]">
                      <span className="sm:hidden">Angin</span>
                      <span className="hidden sm:inline">Kecepatan Angin</span>
                    </span>
                    <p className="mt-0.5 sm:mt-2 font-display text-lg sm:text-3xl font-semibold text-[#18231D] tabular-nums whitespace-nowrap">
                      {weather.current.windSpeedKmh} <span className="text-xs sm:text-xl font-medium">km/j</span>
                    </p>
                    <p className="mt-1.5 hidden text-xs text-[#66766D] sm:block">Ketinggian 10 m</p>
                  </div>
                  <MetricIllustration kind="wind" size="sm" className="order-1 sm:order-2 sm:h-12 sm:w-12" />
                </div>
              </Card>
            </div>

            <div className="mt-4 grid gap-4 lg:grid-cols-12">
              <Card className="min-w-0 lg:col-span-8">
                <CardHeader
                  title="Prakiraan Suhu & Kelembapan BMKG"
                  description="Data prakiraan tiap 3 jam dari BMKG Open Data · bukan sensor fisik di lahan."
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
