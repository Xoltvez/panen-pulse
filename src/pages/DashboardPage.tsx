import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  MapPin,
  ChevronRight,
  ArrowRight,
  Droplets,
  Wind,
  CloudSun,
  Sprout,
  ChartNoAxesColumnIncreasing,
  Clock,
  Sunrise,
  Sun,
  Sunset,
  Moon,
  CloudRain,
  CloudLightning,
} from "lucide-react";
import { WeatherIllustration } from "@/components/ui/WeatherIllustration";
import { DiseaseLeafIllustration } from "@/components/ui/DiseaseLeafIllustration";
import { SelectDropdown } from "@/components/ui/SelectDropdown";
import {
  MetricIllustration,
  type MetricIllustrationKind,
} from "@/components/ui/MetricIllustration";
import { DashboardGardenAtmosphere } from "@/components/dashboard/DashboardGardenAtmosphere";
import { FirstLoginLocationModal } from "@/components/dashboard/FirstLoginLocationModal";
import {
  consumePendingOAuthRegion,
  shouldPromptFirstLoginLocation,
} from "@/lib/locationOnboarding";
import {
  resolveGardenScene,
  useRealtimeGardenPeriod,
  type GardenDemoMode,
} from "@/components/dashboard/gardenTimePeriod";
import { DISEASE_GUIDES } from "@/data/diseases";
import { matchesRegionScope } from "@/data/regions";
import { triggerAppTour } from "@/lib/appTour";
import { useAuth } from "@/hooks/useAuth";
import { useBentoReveal } from "@/hooks/useBentoReveal";
import {
  assessEnvironmentalDiseaseRisk,
  fetchBmkgWeatherForCurrentDeviceLocation,
  fetchBmkgWeatherForLocationName,
} from "@/services/weatherService";
import { getCachedDiagnoses, listDiagnoses } from "@/services/diagnosisService";
import { getCachedFarms, listFarms } from "@/services/farmService";
import {
  getUserProfile,
  resolveUserAccountLocation,
  USER_PROFILE_CHANGE_EVENT,
} from "@/services/profileService";
import {
  listActiveBroadcastAlerts,
  subscribeBroadcastRealtime,
} from "@/services/adminService";
import type {
  AdminBroadcastAlert,
  DiagnosisRecord,
  Farm,
  WeatherSnapshot,
} from "@/types/domain";
import { formatIndonesianDate } from "@/lib/utils";
import "./dashboard.css";
const GARDEN_MODE_OPTIONS: ReadonlyArray<{
  id: GardenDemoMode;
  label: string;
  Icon: typeof Clock;
}> = [
  { id: "auto", label: "Auto", Icon: Clock },
  { id: "pagi", label: "Pagi", Icon: Sunrise },
  { id: "siang", label: "Siang", Icon: Sun },
  { id: "sore", label: "Sore", Icon: Sunset },
  { id: "malam", label: "Malam", Icon: Moon },
  { id: "hujan", label: "Hujan", Icon: CloudRain },
  { id: "petir", label: "Petir", Icon: CloudLightning },
];

export function DashboardPage() {
  const {
    user,
    isConfigured,
    isLoading: authLoading,
    isDemo,
    isAdmin,
    isSuperAdmin,
  } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const containerRef = useRef<HTMLDivElement>(null);
  useBentoReveal(containerRef);

  useEffect(() => {
    const requestedTour = searchParams.get("tour") === "1";
    if (requestedTour) {
      triggerAppTour();
      const next = new URLSearchParams(searchParams);
      next.delete("tour");
      setSearchParams(next, { replace: true });
      return;
    }
  }, [searchParams, setSearchParams]);

  const [weather, setWeather] = useState<WeatherSnapshot | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(true);
  const [weatherError, setWeatherError] = useState<string | null>(null);

  const [farms, setFarms] = useState<Farm[]>(() => getCachedFarms() ?? []);
  const [selectedFarmId, setSelectedFarmId] = useState<string>("all");
  const [diagnoses, setDiagnoses] = useState<DiagnosisRecord[]>(
    () => getCachedDiagnoses(100) ?? [],
  );
  const [profileLocation, setProfileLocation] = useState<string>(() =>
    resolveUserAccountLocation(null, user)
  );
  const [profileFullName, setProfileFullName] = useState<string>("");
  const [accountReady, setAccountReady] = useState(false);
  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [pendingOAuthRegion, setPendingOAuthRegion] = useState<string>("");
  const [loadError, setLoadError] = useState(false);
  const [broadcasts, setBroadcasts] = useState<AdminBroadcastAlert[]>([]);
  const [dismissedBroadcastIds, setDismissedBroadcastIds] = useState<string[]>(
    [],
  );
  const realtimeGardenPeriod = useRealtimeGardenPeriod();
  const [gardenDemoMode, setGardenDemoMode] = useState<GardenDemoMode>("auto");
  const gardenScene = resolveGardenScene(
    gardenDemoMode,
    realtimeGardenPeriod,
    weather?.current.conditionLabel,
    weather?.current.windSpeedKmh,
  );

  useEffect(() => {
    let active = true;
    const loadAlerts = () => {
      listActiveBroadcastAlerts()
        .then((items) => {
          if (active) setBroadcasts(items);
        })
        .catch(() => { });
    };
    loadAlerts();
    const unsub = subscribeBroadcastRealtime(loadAlerts);
    return () => {
      active = false;
      unsub();
    };
  }, []);

  useEffect(() => {
    if (authLoading) return;

    if (!user || !isConfigured) {
      setFarms([]);
      setDiagnoses([]);
      setProfileLocation("");
      setAccountReady(true);
      return;
    }

    let active = true;
    setLoadError(false);
    setProfileLocation((prev) => prev || resolveUserAccountLocation(null, user));

    Promise.all([listFarms(), listDiagnoses(100), getUserProfile(user.id)])
      .then(([farmList, diagList, profile]) => {
        if (!active) return;
        setFarms(farmList);
        setDiagnoses(diagList);
        setProfileLocation(resolveUserAccountLocation(profile, user));
        setProfileFullName(profile?.fullName ?? "");
      })
      .catch(() => {
        if (active) setLoadError(true);
      })
      .finally(() => {
        if (active) setAccountReady(true);
      });

    const handleProfileUpdate = () => {
      getUserProfile(user.id)
        .then((profile) => {
          if (active) {
            setProfileLocation(resolveUserAccountLocation(profile, user));
            setProfileFullName(profile?.fullName ?? "");
          }
        })
        .catch(() => {});
    };
    window.addEventListener(USER_PROFILE_CHANGE_EVENT, handleProfileUpdate);

    return () => {
      active = false;
      window.removeEventListener(
        USER_PROFILE_CHANGE_EVENT,
        handleProfileUpdate,
      );
    };
  }, [user, isConfigured, authLoading]);

  useEffect(() => {
    const shouldPrompt = shouldPromptFirstLoginLocation({
      userId: user?.id,
      isConfigured,
      isDemo,
      isAdmin,
      isSuperAdmin,
      authLoading,
      accountReady,
      loadError,
      profileLocation,
    });
    if (!shouldPrompt) {
      setLocationModalOpen(false);
      return;
    }
    const pending = consumePendingOAuthRegion();
    if (pending) {
      setPendingOAuthRegion(pending);
    }
    setLocationModalOpen(true);
  }, [
    authLoading,
    accountReady,
    loadError,
    user,
    isConfigured,
    isDemo,
    isAdmin,
    isSuperAdmin,
    profileLocation,
  ]);

  useEffect(() => {
    if (authLoading || !accountReady) return;

    let active = true;
    const selectedFarm =
      selectedFarmId !== "all"
        ? farms.find((f) => f.id === selectedFarmId)
        : undefined;
    const accountLocation = profileLocation.trim();
    const targetLocation =
      selectedFarm?.location?.trim() ||
      accountLocation ||
      farms[0]?.location?.trim() ||
      "";

    setWeatherLoading(true);
    setWeather(null);
    setWeatherError(null);
    const request = targetLocation
      ? fetchBmkgWeatherForLocationName(targetLocation)
      : fetchBmkgWeatherForCurrentDeviceLocation();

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
            err instanceof Error ? err.message : "Gagal memuat data cuaca.",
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
    if (selectedFarmId === "all") return diagnoses;
    return diagnoses.filter((d) => d.farmId === selectedFarmId);
  }, [diagnoses, selectedFarmId]);

  const stats = useMemo(() => {
    const total = filteredDiagnoses.length;
    const healthy = filteredDiagnoses.filter(
      (d) => !d.isUncertain && d.predictedClass === "Healthy",
    ).length;
    const suspected = filteredDiagnoses.filter(
      (d) => !d.isUncertain && d.predictedClass !== "Healthy",
    ).length;
    const healthyPct = total > 0 ? Math.round((healthy / total) * 100) : 0;
    return { total, healthy, suspected, healthyPct };
  }, [filteredDiagnoses]);

  const greetingName =
    profileFullName.trim() ||
    (user?.user_metadata?.full_name as string | undefined) ||
    (user?.user_metadata?.name as string | undefined) ||
    user?.email?.split("@")[0] ||
    "Petani";

  const risk = weather
    ? assessEnvironmentalDiseaseRisk(
      weather.current.temperatureC,
      weather.current.relativeHumidity,
      weather.current.precipitationMm,
    )
    : null;

  const [period, setPeriod] = useState(7);
  const days = Array.from({ length: period }, (_, i) => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - period + 1 + i);
    const next = new Date(d);
    next.setDate(next.getDate() + 1);
    const records = filteredDiagnoses.filter((r) => {
      const t = Date.parse(r.createdAt);
      return t >= +d && t < +next && !r.isUncertain;
    });
    return {
      date: d,
      healthy: records.filter((r) => r.predictedClass === "Healthy").length,
      suspected: records.filter((r) => r.predictedClass !== "Healthy").length,
    };
  });
  const peak = Math.max(
    4,
    ...days.map((d) => Math.max(d.healthy, d.suspected)),
  );
  const recent = [...filteredDiagnoses]
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .slice(0, 3);
  const hasChartData = days.some((d) => d.healthy + d.suspected > 0);
  return (
    <div className="farmer-dashboard" ref={containerRef}>
      {loadError && (
        <p className="dashboard-data-error" role="status">
          Data akun belum berhasil dimuat. Ringkasan mungkin belum lengkap. Muat
          ulang untuk mencoba kembali.
        </p>
      )}
      {broadcasts
        .filter((alert) => {
          if (dismissedBroadcastIds.includes(alert.id)) return false;
          const farmerLocations = [
            ...farms.map((f) => f.location),
            profileLocation,
          ].filter(Boolean);
          if (farmerLocations.length === 0) return true;
          return farmerLocations.some((loc) =>
            matchesRegionScope(loc, alert.targetRegion),
          );
        })
        .map((alert) => {
          const toneClasses =
            alert.severity === "danger"
              ? "border-[#FCA5A5] bg-[#FEF2F2] text-[#991B1B]"
              : alert.severity === "warning"
                ? "border-[#FCD34D] bg-[#FFFBEB] text-[#92400E]"
                : "border-[#BFDBFE] bg-[#EFF6FF] text-[#1E40AF]";
          return (
            <div
              key={alert.id}
              role="status"
              className={`mb-3 flex items-start justify-between gap-3 rounded-2xl border px-4 py-3 text-xs sm:text-sm ${toneClasses}`}
            >
              <div className="min-w-0">
                <p className="font-semibold">
                  Peringatan Dini PPL · {alert.title}{" "}
                  <span className="font-normal opacity-80">
                    ({alert.targetRegion})
                  </span>
                </p>
                <p className="mt-0.5 text-xs leading-relaxed opacity-90">
                  {alert.message}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setDismissedBroadcastIds((prev) => [...prev, alert.id])
                }
                aria-label="Tutup peringatan"
                className="shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold opacity-70 hover:opacity-100 cursor-pointer"
              >
                Tutup
              </button>
            </div>
          );
        })}
      <section
        className="dashboard-hero-grid"
        data-tour="dashboard-weather-scanner"
        data-garden-period={gardenScene.period}
        data-garden-weather={gardenScene.weather}
        data-garden-scene={gardenScene.isDarkScene ? "dark" : "light"}
        data-bento
      >
        <div className="dashboard-welcome">
          <DashboardGardenAtmosphere
            period={gardenScene.period}
            weather={gardenScene.weather}
            windSpeedKmh={gardenScene.windSpeedKmh}
          />
          <div className="dashboard-welcome-copy">
            <h1>
              Halo, {isDemo ? "Petani" : greetingName.split(" ")[0]}!
              <Sprout aria-hidden="true" />
            </h1>
            <p>
              Pantau kesehatan tanaman tomat Anda
              <br className="hidden sm:block" /> dengan teknologi AI dari
              PanenPulse.
            </p>
            <div className="dashboard-hero-controls">
              <Link className="dashboard-primary" to="/diagnosis">
                Mulai Diagnosis <ArrowRight size={18} />
              </Link>
              {(() => {
                const activeMode =
                  GARDEN_MODE_OPTIONS.find((m) => m.id === gardenDemoMode) ??
                  GARDEN_MODE_OPTIONS[0]!;
                const ActiveIcon = activeMode.Icon;
                return (
                  <SelectDropdown
                    ariaLabel="Mode suasana kebun"
                    value={gardenDemoMode}
                    onChange={(val) =>
                      setGardenDemoMode(val as GardenDemoMode)
                    }
                    leftIcon={
                      <ActiveIcon
                        className="h-3.5 w-3.5 shrink-0"
                        aria-hidden="true"
                      />
                    }
                    options={GARDEN_MODE_OPTIONS.map((m) => ({
                      value: m.id,
                      label: m.label,
                    }))}
                    triggerClassName="dashboard-scene-select"
                    menuClassName="min-w-[144px]"
                  />
                );
              })()}
            </div>
          </div>
        </div>
        <Link
          className="dashboard-weather"
          to="/weather"
          aria-label="Lihat detail cuaca"
        >
          {weatherLoading ? (
            <div className="weather-pending">
              <CloudSun size={38} />
              <p>Memuat cuaca kebun…</p>
            </div>
          ) : weather ? (
            <>
              <span className="dashboard-weather-location">
                <MapPin size={12} />
                <span className="truncate">{weather.locationName}</span>
                <ChevronRight size={13} />
              </span>
              <div className="dashboard-weather-main">
                <WeatherIllustration
                  conditionLabel={weather.current.conditionLabel}
                  size="lg"
                />
                <div>
                  <strong>
                    {Math.round(weather.current.temperatureC * 10) / 10}°C
                  </strong>
                  <p>{weather.current.conditionLabel}</p>
                </div>
              </div>
              <div className="dashboard-weather-values">
                <span>
                  <Droplets size={20} />
                  <b>
                    {weather.current.relativeHumidity}%<small>Kelembapan</small>
                  </b>
                </span>
                <span>
                  <Wind size={20} />
                  <b>
                    {weather.current.windSpeedKmh} km/j<small>Angin</small>
                  </b>
                </span>
              </div>
              <small className="dashboard-weather-source">
                {weather.current.source} ·{" "}
                {new Date(weather.current.observedAt).toLocaleTimeString(
                  "id-ID",
                  { hour: "2-digit", minute: "2-digit" },
                )}
              </small>
            </>
          ) : (
            <div className="weather-pending">
              <CloudSun size={36} />
              <strong>Cuaca belum tersedia</strong>
              <p>
                {weatherError
                  ? "Pilih lokasi di halaman Cuaca untuk mencoba kembali."
                  : "Atur lokasi kebun untuk melihat cuaca."}
              </p>
              <span>
                Atur lokasi <ArrowRight size={14} />
              </span>
            </div>
          )}
        </Link>
      </section>
      <div className="dashboard-scope">
        {farms.length > 0 && (
          <SelectDropdown
            ariaLabel="Pilih kebun"
            value={selectedFarmId}
            onChange={setSelectedFarmId}
            leftIcon={<MapPin className="h-3.5 w-3.5 text-[#1D9A5C]" />}
            options={[
              { value: "all", label: "Semua kebun" },
              ...farms.map((f) => ({
                value: f.id,
                label: f.name,
              })),
            ]}
            triggerClassName="h-9 max-w-[260px] rounded-full border border-[#DCE5DA] bg-white px-3.5 text-xs font-semibold text-[#173F2D] shadow-[0_2px_6px_rgba(20,38,28,0.04)] hover:border-[#B6C8B4]"
            menuClassName="min-w-[220px]"
          />
        )}
        <span className="hidden sm:inline">Ringkasan pemeriksaan tersimpan</span>
      </div>
      <div className="dashboard-stat-grid" data-tour="dashboard-metrics">
        {(
          [
            {
              label: "Total Diagnosis",
              value: stats.total,
              illustration: "leaf-scan",
              kind: "total",
              to: "/history",
            },
            {
              label: "Daun Sehat",
              value: stats.healthy,
              illustration: "shield-safe",
              kind: "healthy",
              to: "/history",
            },
            {
              label: "Gejala Terdeteksi",
              value: stats.suspected,
              illustration: "shield-warn",
              kind: "warning",
              to: "/history",
            },
            {
              label: "Risiko Cuaca",
              value: risk
                ? risk.level[0]!.toUpperCase() + risk.level.slice(1)
                : "Belum ada",
              illustration: "rain",
              kind: "risk",
              to: "/weather",
            },
          ] as Array<{
            label: string;
            value: string | number;
            illustration: MetricIllustrationKind;
            kind: "total" | "healthy" | "warning" | "risk";
            to: string;
          }>
        ).map(({ label, value, illustration, kind, to }) => (
          <Link
            className={"dashboard-stat " + kind}
            to={to}
            key={label}
            data-bento
          >
            <MetricIllustration kind={illustration} size="sm" />
            <p>{label}</p>
            <strong>
              {!accountReady && kind !== "risk" ? "Memuat…" : value}
            </strong>
            {kind === "risk" && (
              <div className="dashboard-risk-track">
                <i
                  style={{
                    width: risk
                      ? { rendah: "28%", sedang: "60%", tinggi: "92%" }[
                      risk.level
                      ] || "0%"
                      : "0%",
                  }}
                />
              </div>
            )}
          </Link>
        ))}
      </div>
      <div className="dashboard-content-grid">
        <section className="dashboard-panel dashboard-trend" data-bento>
          <div className="dashboard-panel-head">
            <h2>
              <ChartNoAxesColumnIncreasing size={18} />
              Tren Diagnosis
            </h2>
            <SelectDropdown
              ariaLabel="Periode tren diagnosis"
              value={String(period)}
              onChange={(val) => setPeriod(Number(val))}
              options={[
                { value: "7", label: "7 hari terakhir" },
                { value: "14", label: "14 hari terakhir" },
              ]}
              triggerClassName="h-8 rounded-full border border-[#E6E8E3] bg-[#F8F9F7] px-3 text-xs font-medium text-[#173F2D] hover:border-[#C5D2C3]"
              menuClassName="min-w-[152px]"
            />
          </div>
          <div className="dashboard-chart-key">
            <span>Sehat</span>
            <span>Gejala terdeteksi</span>
          </div>
          <div
            className="dashboard-chart"
            role="img"
            aria-label={
              "Tren " +
              period +
              " hari terakhir. " +
              days.reduce((n, d) => n + d.healthy, 0) +
              " hasil sehat dan " +
              days.reduce((n, d) => n + d.suspected, 0) +
              " hasil bergejala."
            }
          >
            <div className="chart-lines">
              {[
                peak,
                Math.round(peak * 0.75),
                Math.round(peak * 0.5),
                Math.round(peak * 0.25),
                0,
              ].map((n, i) => (
                <div key={i}>
                  <span>{n}</span>
                </div>
              ))}
            </div>
            <div className="chart-columns">
              {days.map((d, i) => (
                <div
                  className="chart-day"
                  key={i}
                  title={
                    d.date.toLocaleDateString("id-ID") +
                    " · " +
                    d.healthy +
                    " sehat · " +
                    d.suspected +
                    " bergejala"
                  }
                >
                  <div>
                    <i style={{ height: (d.healthy / peak) * 100 + "%" }} />
                    <i style={{ height: (d.suspected / peak) * 100 + "%" }} />
                  </div>
                  <span>
                    {period === 7
                      ? d.date.toLocaleDateString("id-ID", { weekday: "short" })
                      : d.date.getDate()}
                  </span>
                </div>
              ))}
            </div>
            {!hasChartData && (
              <div className="dashboard-chart-empty">
                <Sprout size={26} />
                <b>Belum ada pemeriksaan</b>
                <span>Hasil yang tersimpan akan muncul di sini.</span>
              </div>
            )}
          </div>
          <p className="dashboard-chart-note">
            Berdasarkan hingga 100 catatan terakhir. Hasil belum pasti tidak
            dihitung sebagai sehat atau bergejala.
          </p>
        </section>
        <section className="dashboard-panel dashboard-recent" data-bento>
          <div className="dashboard-panel-head">
            <h2>Riwayat Diagnosis</h2>
            <Link to="/history">
              Lihat semua <ArrowRight size={13} />
            </Link>
          </div>
          {recent.length ? (
            recent.map((r) => (
              <Link className="dashboard-history-row" to="/history" key={r.id}>
                {r.imageUrl ? (
                  <img src={r.imageUrl} alt="Foto daun tersimpan" />
                ) : (
                  <DiseaseLeafIllustration
                    disease={r.predictedClass}
                    size="sm"
                  />
                )}
                <div>
                  <h3>
                    {r.isUncertain
                      ? "Perlu diperiksa ulang"
                      : DISEASE_GUIDES[r.predictedClass].indonesianName.split(
                        " (",
                      )[0]}
                  </h3>
                  <time dateTime={r.createdAt}>
                    {formatIndonesianDate(r.createdAt)}
                  </time>
                </div>
                <span
                  className={
                    r.isUncertain || r.predictedClass !== "Healthy"
                      ? "attention"
                      : ""
                  }
                >
                  {r.isUncertain
                    ? "Belum pasti"
                    : r.predictedClass === "Healthy"
                      ? "Sehat"
                      : "Periksa"}
                </span>
              </Link>
            ))
          ) : (
            <div className="dashboard-history-empty">
              <DiseaseLeafIllustration disease="Healthy" size="lg" />
              <h3>Mulai dari satu daun</h3>
              <p>
                Belum ada riwayat diagnosis.
                <br />
                Simpan pemeriksaan pertama Anda.
              </p>
              <Link to="/diagnosis">
                Pindai daun <ArrowRight size={14} />
              </Link>
            </div>
          )}
        </section>
        <Link to="/farms" className="dashboard-garden-promo" data-bento>
          <img
            src="/images/greenhouse-card.webp"
            alt="Tanaman tomat di rumah kaca"
          />
          <div>
            <span>KEBUN ANDA, LEBIH DEKAT</span>
            <h2>
              Simulasi Kebun
              <br />
              3D Interaktif
            </h2>
            <p>Jelajahi petak dan pantau tanaman dari perspektif baru.</p>
            <span className="dashboard-promo-cta">
              Coba sekarang <ArrowRight size={15} />
            </span>
          </div>
        </Link>
      </div>
      {user && !isDemo && (
        <FirstLoginLocationModal
          open={locationModalOpen}
          userId={user.id}
          initialFullName={
            profileFullName.trim() ||
            (user.user_metadata?.full_name as string | undefined) ||
            (user.user_metadata?.name as string | undefined) ||
            ""
          }
          prefillRegion={pendingOAuthRegion}
          onSaved={(savedLocation) => {
            setProfileLocation(savedLocation);
            setLocationModalOpen(false);
          }}
          onDismiss={() => setLocationModalOpen(false)}
        />
      )}
    </div>
  );
}
