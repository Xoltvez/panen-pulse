import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ScanLine,
  ArrowUpRight,
  MapPin,
  Compass,
} from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { SelectDropdown } from '@/components/ui/SelectDropdown';
import { WeatherIllustration } from '@/components/ui/WeatherIllustration';
import { MetricIllustration } from '@/components/ui/MetricIllustration';
import { HumidityForecastCard } from '@/components/dashboard/HumidityForecastCard';
import { HealthyRatioCard } from '@/components/dashboard/HealthyRatioCard';
import {
  DASHBOARD_TOUR_STORAGE_KEY,
  triggerAppTour,
} from '@/lib/appTour';
import { useAuth } from '@/hooks/useAuth';
import { useBentoReveal } from '@/hooks/useBentoReveal';
import {
  assessEnvironmentalDiseaseRisk,
  fetchWeatherForCurrentDeviceLocation,
  fetchWeatherForLocationName,
} from '@/services/weatherService';
import {
  getCachedDiagnoses,
  listDiagnoses,
} from '@/services/diagnosisService';
import { getCachedFarms, listFarms } from '@/services/farmService';
import { getUserProfile } from '@/services/profileService';
import type { DiagnosisRecord, Farm, WeatherSnapshot } from '@/types/domain';
import { formatConfidencePercent, formatIndonesianDate } from '@/lib/utils';

export function DashboardPage() {
  const { user, isConfigured, isLoading: authLoading, isDemo, signOut } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const containerRef = useRef<HTMLDivElement>(null);
  useBentoReveal(containerRef);

  useEffect(() => {
    const requestedTour = searchParams.get('tour') === '1';
    if (requestedTour) {
      triggerAppTour();
      const next = new URLSearchParams(searchParams);
      next.delete('tour');
      setSearchParams(next, { replace: true });
      return;
    }

    try {
      const done = window.localStorage.getItem(DASHBOARD_TOUR_STORAGE_KEY);
      if (!done) {
        const timer = window.setTimeout(() => triggerAppTour(), 700);
        return () => window.clearTimeout(timer);
      }
    } catch {
      // Ignore storage errors
    }
    return undefined;
  }, [searchParams, setSearchParams]);

  const [weather, setWeather] = useState<WeatherSnapshot | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(true);
  const [weatherError, setWeatherError] = useState<string | null>(null);

  const [farms, setFarms] = useState<Farm[]>(() => getCachedFarms() ?? []);
  const [selectedFarmId, setSelectedFarmId] = useState<string>('all');
  const [diagnoses, setDiagnoses] = useState<DiagnosisRecord[]>(
    () => getCachedDiagnoses(100) ?? []
  );
  const [profileLocation, setProfileLocation] = useState<string>('');
  const [accountReady, setAccountReady] = useState(false);

  useEffect(() => {
    if (authLoading) return;

    if (!user || !isConfigured) {
      setFarms([]);
      setDiagnoses([]);
      setProfileLocation('');
      setAccountReady(true);
      return;
    }

    let active = true;
    Promise.all([listFarms(), listDiagnoses(100), getUserProfile(user.id)])
      .then(([farmList, diagList, profile]) => {
        if (!active) return;
        setFarms(farmList);
        setDiagnoses(diagList);
        setProfileLocation(profile?.defaultLocation ?? '');
      })
      .catch(() => {
        // Keep empty arrays safely when tables aren't initialized yet
      })
      .finally(() => {
        if (active) setAccountReady(true);
      });

    return () => {
      active = false;
    };
  }, [user, isConfigured, authLoading]);

  useEffect(() => {
    if (authLoading || !accountReady) return;

    let active = true;
    const selectedFarm = farms.find((f) => f.id === selectedFarmId);
    const normalizedProfileLoc =
      profileLocation.trim().toLowerCase() === 'lembang, jawa barat'
        ? ''
        : profileLocation.trim();
    const targetLocation =
      selectedFarm?.location || farms[0]?.location || normalizedProfileLoc || '';

    setWeatherLoading(true);
    const request = targetLocation
      ? fetchWeatherForLocationName(targetLocation)
      : fetchWeatherForCurrentDeviceLocation();

    request
      .then((snapshot) => {
        if (active) {
          setWeather(snapshot);
          setWeatherError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setWeatherError(
            err instanceof Error ? err.message : 'Gagal memuat data cuaca.'
          );
        }
      })
      .finally(() => {
        if (active) setWeatherLoading(false);
      });

    return () => {
      active = false;
    };
  }, [farms, selectedFarmId, profileLocation, authLoading, accountReady]);

  const filteredDiagnoses = useMemo(() => {
    if (selectedFarmId === 'all') return diagnoses;
    return diagnoses.filter((d) => d.farmId === selectedFarmId);
  }, [diagnoses, selectedFarmId]);

  const stats = useMemo(() => {
    const total = filteredDiagnoses.length;
    const healthy = filteredDiagnoses.filter(
      (d) => d.predictedClass === 'Healthy'
    ).length;
    const suspected = total - healthy;
    const healthyPct = total > 0 ? Math.round((healthy / total) * 100) : 0;
    return { total, healthy, suspected, healthyPct };
  }, [filteredDiagnoses]);

  const greetingName =
    (user?.user_metadata?.full_name as string | undefined) ||
    user?.email?.split('@')[0] ||
    'Petani';

  const risk = weather
    ? assessEnvironmentalDiseaseRisk(
      weather.current.temperatureC,
      weather.current.relativeHumidity,
      weather.current.precipitationMm
    )
    : null;

  const latestDiagnosis = filteredDiagnoses[0] ?? null;

  const riskTone =
    risk?.level === 'tinggi'
      ? 'coral'
      : risk?.level === 'sedang'
        ? 'amber'
        : 'emerald';

  return (
    <AppShell
      title={`Halo, ${greetingName}!`}
      subtitle="Ringkasan kondisi kebun tomat dan pemantauan lingkungan hari ini."
      headerRight={
        <div
          data-tour="dashboard-header-actions"
          className="flex flex-wrap items-center gap-2"
        >
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => triggerAppTour()}
            className="h-10 rounded-full bg-white px-3.5 text-xs font-medium"
            leftIcon={<Compass className="h-3.5 w-3.5 text-[#1D9A5C]" />}
          >
            Tour
          </Button>
          {farms.length > 0 ? (
            <SelectDropdown
              ariaLabel="Pilih Kebun"
              value={selectedFarmId}
              onChange={setSelectedFarmId}
              leftIcon={<MapPin className="h-3.5 w-3.5 text-[#1D9A5C]" />}
              options={[
                { value: 'all', label: `Semua Kebun (${farms.length})` },
                ...farms.map((f) => ({
                  value: f.id,
                  label: f.name,
                })),
              ]}
              triggerClassName="h-10 rounded-full border border-[#E6E8E3] bg-white px-3.5 text-xs font-medium text-[#18231D]"
            />
          ) : (
            <Link
              to={user ? '/farms' : '/weather'}
              className="inline-flex h-10 items-center gap-2 rounded-full border border-[#E6E8E3] bg-white px-4 text-xs font-medium text-[#18231D] hover:bg-[#F6F7F4] transition-colors"
            >
              <MapPin className="h-3.5 w-3.5 text-[#1D9A5C]" />
              <span>{weather?.locationName ?? 'Mendeteksi lokasi...'}</span>
            </Link>
          )}

          <Link to="/diagnosis">
            <Button
              size="sm"
              className="h-10 rounded-full px-4"
              leftIcon={<ScanLine className="h-3.5 w-3.5 text-[#B8E986]" />}
            >
              Mulai Diagnosis
            </Button>
          </Link>
        </div>
      }
    >
      <div ref={containerRef}>
        {isDemo && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#CBEAD6] bg-[#ECFDF5] px-4 py-2.5 text-xs text-[#14532D]">
            <p className="leading-relaxed">
              <strong>Mode Akun Demo aktif</strong> (<code>demo@panenpulse.id</code>)
              {' · '}Seluruh fitur terbuka dengan data lokal sementara di browser ini.
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <Link
                to="/register"
                onClick={() => void signOut()}
                className="rounded-full bg-[#174C38] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#174C38] transition-colors"
              >
                Buat Akun Permanen
              </Link>
            </div>
          </div>
        )}

        {/* Row 1: Weather + Greenhouse Hero Scanner */}
        <div
          data-tour="dashboard-weather-scanner"
          className="grid gap-4 lg:grid-cols-12 items-stretch"
        >
          <div className="lg:col-span-7 min-w-0">
            <Card data-bento className="h-full flex flex-col justify-center p-5 sm:p-6">
              {weatherLoading ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  <Skeleton className="h-32" />
                  <Skeleton className="h-32" />
                </div>
              ) : weather ? (
                <div className="grid gap-5 sm:grid-cols-12 sm:items-center">
                  <div className="sm:col-span-5 flex flex-col justify-between">
                    <div className="flex items-center justify-between sm:flex-col sm:items-start gap-2">
                      <span className="text-base font-semibold text-[#18231D]">
                        {weather.current.conditionLabel}
                      </span>
                      <WeatherIllustration
                        conditionLabel={weather.current.conditionLabel}
                        size="lg"
                      />
                    </div>

                    <div className="mt-2 sm:mt-3">
                      <p className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#18231D] tabular-nums">
                        {weather.current.temperatureC}°C
                      </p>
                      <p className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-[#174C38]">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-[#1D9A5C]" />
                        <span className="truncate">{weather.locationName}</span>
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#808F86]">
                        {weather.current.source} ·{' '}
                        {formatIndonesianDate(weather.current.observedAt)}
                      </p>
                    </div>
                  </div>

                  <div className="sm:col-span-7 space-y-2.5">
                    <div className="flex items-center justify-between rounded-full border border-[#E2E8DF] bg-[#F7F9F6] px-3.5 py-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] transition-all hover:border-[#C5D1C1] hover:bg-white">
                      <span className="inline-flex items-center gap-2.5 text-xs sm:text-[13px] font-medium text-[#5E6D64]">
                        <MetricIllustration kind="thermometer" size="xs" />
                        Suhu Udara
                      </span>
                      <span className="text-sm font-semibold text-[#18231D] tabular-nums">
                        {weather.current.temperatureC} °C
                      </span>
                    </div>

                    <div className="flex items-center justify-between rounded-full border border-[#E2E8DF] bg-[#F7F9F6] px-3.5 py-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] transition-all hover:border-[#C5D1C1] hover:bg-white">
                      <span className="inline-flex items-center gap-2.5 text-xs sm:text-[13px] font-medium text-[#5E6D64]">
                        <MetricIllustration kind="wind" size="xs" />
                        Kecepatan Angin
                      </span>
                      <span className="text-sm font-semibold text-[#18231D] tabular-nums">
                        {weather.current.windSpeedKmh} km/j
                      </span>
                    </div>

                    <div className="flex items-center justify-between rounded-full border border-[#E2E8DF] bg-[#F7F9F6] px-3.5 py-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] transition-all hover:border-[#C5D1C1] hover:bg-white">
                      <span className="inline-flex items-center gap-2.5 text-xs sm:text-[13px] font-medium text-[#5E6D64]">
                        <MetricIllustration kind="humidity" size="xs" />
                        Kelembapan
                      </span>
                      <span className="text-sm font-semibold text-[#18231D] tabular-nums">
                        {weather.current.relativeHumidity} %
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-[#D65B58]">
                  {weatherError ?? 'Data cuaca tidak tersedia saat ini.'}
                </p>
              )}
            </Card>
          </div>

          <div className="lg:col-span-5 min-w-0">
            <Card data-bento padded={false} className="h-full overflow-hidden p-2">
              <div className="relative h-48 sm:h-52 lg:h-full overflow-hidden rounded-[18px]">
                <img
                  src="/images/tomato-greenhouse-hd.jpg"
                  alt="Area tanaman tomat"
                  className="absolute inset-0 h-full w-full object-cover"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0C1D13]/55 via-transparent to-transparent" />
                <div className="absolute inset-x-3 bottom-3 flex items-center justify-between gap-3 rounded-2xl border border-white/30 bg-[#10261A]/65 px-3.5 py-2.5 text-white backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_16px_36px_rgba(0,0,0,0.3)]">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">
                      Pemindai Daun Tomat AI
                    </p>
                    <p className="mt-0.5 text-xs text-white/85 truncate">
                      Deteksi 6 Kondisi · Cepat di Perangkat
                    </p>
                  </div>
                  <Link
                    to="/diagnosis"
                    className="inline-flex shrink-0 items-center gap-1 rounded-full border border-white/40 bg-white px-3.5 py-2 text-xs font-semibold text-[#18231D] shadow-sm hover:bg-[#B8E986] transition-colors"
                  >
                    <span>Pindai</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </Card>
          </div>
        </div>

        {/* Row 2: 4 Metric Cards */}
        <div
          data-tour="dashboard-metrics"
          className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4 sm:gap-4"
        >
          <Card
            data-bento
            tone="green"
            interactive
            className="h-full min-w-0 flex flex-col justify-between p-4 sm:p-5"
          >
            <div className="flex items-center justify-between">
              <MetricIllustration kind="farm" size="xs" />
              <Link
                to="/diagnosis"
                aria-label="Mulai AI Diagnosis"
                className="flex h-7 w-7 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 transition-colors"
              >
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="mt-3">
              <p className="text-xs font-medium text-white/95">
                Kondisi Sehat
              </p>
              <p className="mt-1 font-display text-3xl font-semibold tabular-nums">
                {stats.total > 0 ? `${stats.healthyPct}%` : 'Belum ada'}
              </p>
              <p className="mt-1 text-xs leading-snug text-white/85">
                {stats.total > 0
                  ? `${stats.healthy} dari ${stats.total} pemindaian sehat.`
                  : 'Belum ada pemindaian tersimpan.'}
              </p>
            </div>
          </Card>

          <Card
            data-bento
            interactive
            className="h-full min-w-0 flex flex-col justify-between p-4 sm:p-5"
          >
            <div className="flex items-center justify-between">
              <MetricIllustration kind="leaf-scan" size="xs" />
              <Link
                to="/history"
                aria-label="Lihat Riwayat"
                className="text-[#718078] hover:text-[#18231D]"
              >
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="mt-3">
              <p className="text-xs font-medium text-[#5E6D64]">
                Total Diagnosis
              </p>
              <p className="mt-1 font-display text-3xl font-semibold text-[#18231D] tabular-nums">
                {stats.total}
              </p>
              <p className="mt-1 text-xs text-[#66766D]">
                {user && isConfigured
                  ? 'Rekaman akun Anda'
                  : 'Masuk untuk menyimpan'}
              </p>
            </div>
          </Card>

          <Card
            data-bento
            interactive
            className="h-full min-w-0 flex flex-col justify-between p-4 sm:p-5"
          >
            <div className="flex items-center justify-between">
              <MetricIllustration kind="analytics" size="xs" />
            </div>
            <div className="mt-3">
              <p className="text-xs font-medium text-[#5E6D64]">
                Dugaan Gejala
              </p>
              <p className="mt-1 font-display text-3xl font-semibold text-[#18231D] tabular-nums">
                {stats.suspected}
              </p>
              <p className="mt-1 text-xs text-[#66766D]">
                Kasus perlu perhatian
              </p>
            </div>
          </Card>

          <Card
            data-bento
            interactive
            className="h-full min-w-0 flex flex-col justify-between p-4 sm:p-5"
          >
            <div className="flex items-center justify-between">
              <MetricIllustration
                kind={
                  riskTone === 'coral'
                    ? 'shield-alert'
                    : riskTone === 'amber'
                      ? 'shield-warn'
                      : 'shield-safe'
                }
                size="xs"
              />
              <Link
                to="/weather"
                aria-label="Detail Cuaca"
                className="text-[#718078] hover:text-[#18231D]"
              >
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="mt-3">
              <p className="text-xs font-medium text-[#5E6D64]">
                Risiko Cuaca
              </p>
              <p className="mt-1 font-display text-xl font-semibold uppercase text-[#18231D]">
                {risk ? risk.level : 'Belum ada'}
              </p>
              <p className="mt-1 text-xs text-[#66766D]">
                {weather
                  ? `RH ${weather.current.relativeHumidity}% · ${weather.current.precipitationMm} mm`
                  : 'Memuat data cuaca'}
              </p>
            </div>
          </Card>
        </div>

        {/* Row 3: Langkah Monitoring Kebun */}
        <div className="mt-4">
          <Card data-bento className="p-5">
            <div className="flex items-center justify-between mb-3.5">
              <h3 className="text-base font-semibold text-[#18231D]">
                Langkah Monitoring Kebun
              </h3>
              <Link
                to="/education"
                className="text-xs font-semibold text-[#174C38] hover:underline"
              >
                Edukasi Visual
              </Link>
            </div>
            <div className="grid gap-3 md:grid-cols-3">
              <Link
                to="/diagnosis"
                className="group flex items-center justify-between rounded-2xl border border-[#DCE5DA] bg-[#F7FAF6] px-4 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] hover:border-[#B8CABA] hover:bg-white hover:shadow-[0_8px_20px_-8px_rgba(23,76,56,0.14)] transition-all active:scale-[0.99]"
              >
                <div className="min-w-0 pr-3">
                  <p className="text-xs sm:text-[13px] font-semibold text-[#18231D]">
                    1. Pindai Foto Daun Tomat
                  </p>
                  <p className="mt-0.5 text-xs text-[#66766D] truncate">
                    Cahaya merata memberi akurasi lebih baik
                  </p>
                </div>
                <MetricIllustration
                  kind="leaf-scan"
                  size="sm"
                  className="transition-transform duration-200 group-hover:scale-105"
                />
              </Link>

              <Link
                to="/weather"
                className="group flex items-center justify-between rounded-2xl border border-[#DCE5DA] bg-[#F7FAF6] px-4 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] hover:border-[#B8CABA] hover:bg-white hover:shadow-[0_8px_20px_-8px_rgba(23,76,56,0.14)] transition-all active:scale-[0.99]"
              >
                <div className="min-w-0 pr-3">
                  <p className="text-xs sm:text-[13px] font-semibold text-[#18231D]">
                    2. Pantau Kelembapan & Hujan
                  </p>
                  <p className="mt-0.5 text-xs text-[#66766D] truncate">
                    Waspadai spora saat RH di atas 80%
                  </p>
                </div>
                <MetricIllustration
                  kind="humidity"
                  size="sm"
                  className="transition-transform duration-200 group-hover:scale-105"
                />
              </Link>

              <Link
                to={user ? '/farms' : '/login'}
                className="group flex items-center justify-between rounded-2xl border border-[#DCE5DA] bg-[#F7FAF6] px-4 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] hover:border-[#B8CABA] hover:bg-white hover:shadow-[0_8px_20px_-8px_rgba(23,76,56,0.14)] transition-all active:scale-[0.99]"
              >
                <div className="min-w-0 pr-3">
                  <p className="text-xs sm:text-[13px] font-semibold text-[#18231D]">
                    3. Kelola Lahan & Riwayat
                  </p>
                  <p className="mt-0.5 text-xs text-[#66766D] truncate">
                    {farms.length > 0
                      ? `${farms.length} kebun terdaftar di akun Anda`
                      : user
                        ? 'Tambahkan kebun pertama Anda'
                        : 'Masuk untuk menyimpan riwayat kebun'}
                  </p>
                </div>
                <MetricIllustration
                  kind="farm"
                  size="sm"
                  className="transition-transform duration-200 group-hover:scale-105"
                />
              </Link>
            </div>
          </Card>
        </div>

        {/* Bottom Bento Row */}
        <div className="mt-4 grid gap-4 lg:grid-cols-12">
          <HumidityForecastCard weather={weather} loading={weatherLoading} />

          <HealthyRatioCard
            total={stats.total}
            healthy={stats.healthy}
            suspected={stats.suspected}
            healthyPct={stats.healthyPct}
          />

          <Card
            data-bento
            className="min-w-0 lg:col-span-4 flex flex-col justify-between p-5"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-[#18231D]">
                  Diagnosis Terbaru
                </h3>
                <p className="mt-0.5 text-xs text-[#66766D]">Riwayat pemindaian Anda</p>
              </div>
              <Link
                to="/history"
                aria-label="Riwayat Diagnosis"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E2E8DF] bg-[#F7F9F6] text-[#5E6D64] hover:bg-[#174C38] hover:text-white transition-colors"
              >
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>

            {latestDiagnosis ? (
              <div className="my-4 rounded-2xl border border-[#DCE5DA] bg-gradient-to-br from-[#F8FBF7] to-[#EFF5ED] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[#18231D] truncate">
                    {latestDiagnosis.predictedClass}
                  </span>
                  <span className="shrink-0 rounded-full border border-[#BFE4CE] bg-[#ECFDF5] px-2.5 py-0.5 text-xs font-semibold text-[#1D9A5C] tabular-nums">
                    {formatConfidencePercent(latestDiagnosis.confidence)}
                  </span>
                </div>
                <p className="text-xs text-[#66766D]">
                  {latestDiagnosis.farmName ?? 'Tanpa kebun'} ·{' '}
                  {formatIndonesianDate(latestDiagnosis.createdAt)}
                </p>
              </div>
            ) : (
              <div className="my-4 flex flex-col items-center rounded-2xl border border-[#DCE5DA] bg-gradient-to-b from-[#F8FBF7] to-[#EFF5ED] p-4 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]">
                <MetricIllustration kind="leaf-scan" size="md" />
                <p className="mt-2.5 text-xs sm:text-[13px] font-semibold text-[#18231D]">
                  Siap Memindai Daun Tomat
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#66766D]">
                  Unggah foto atau pakai kamera untuk mendeteksi bercak daun secara instan.
                </p>
              </div>
            )}

            <Link to="/diagnosis" className="w-full">
              <Button
                variant="outline"
                size="sm"
                className="w-full rounded-full"
              >
                Buka Pemindai Daun
              </Button>
            </Link>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
