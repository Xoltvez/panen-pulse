import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ScanLine,
  ArrowUpRight,
  MapPin,
  Compass,
  Search,
  ChevronDown,
  ChevronRight,
  ArrowRight,
  Droplets,
  Wind,
  CloudSun,
  Leaf,
  Sprout,
  ShieldCheck,
  TriangleAlert,
  ChartNoAxesColumnIncreasing,
  BookOpen,
  History,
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
import { DashboardGardenAtmosphere } from "@/components/dashboard/DashboardGardenAtmosphere";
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
import { getUserProfile } from "@/services/profileService";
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
export function DashboardPage() {
  const { user, isConfigured, isLoading: authLoading, isDemo } = useAuth();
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
  const [profileLocation, setProfileLocation] = useState<string>("");
  const [accountReady, setAccountReady] = useState(false);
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
        .catch(() => {});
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
    Promise.all([listFarms(), listDiagnoses(100), getUserProfile(user.id)])
      .then(([farmList, diagList, profile]) => {
        if (!active) return;
        setFarms(farmList);
        setDiagnoses(diagList);
        setProfileLocation(profile?.defaultLocation ?? "");
      })
      .catch(() => {
        if (active) setLoadError(true);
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
      profileLocation.trim().toLowerCase() === "lembang, jawa barat"
        ? ""
        : profileLocation.trim();
    const targetLocation =
      selectedFarm?.location ||
      farms[0]?.location ||
      normalizedProfileLoc ||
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
    (user?.user_metadata?.full_name as string | undefined) ||
    user?.email?.split("@")[0] ||
    "Petani";

  const risk = weather
    ? assessEnvironmentalDiseaseRisk(
        weather.current.temperatureC,
        weather.current.relativeHumidity,
        weather.current.precipitationMm,
      )
    : null;

  const [query, setQuery] = useState("");
  const [period, setPeriod] = useState(7);
  const shortcuts = [
    ["Diagnosis AI", "/diagnosis", ScanLine],
    ["Kebun 3D", "/farms", Sprout],
    ["Cuaca kebun", "/weather", CloudSun],
    ["Info penyakit", "/diseases", BookOpen],
    ["Riwayat diagnosis", "/history", History],
    ["Edukasi", "/education", Leaf],
  ] as const;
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
      <div className="dashboard-toolbar" data-tour="dashboard-header-actions">
        <div className="dashboard-search">
          <Search size={18} />
          <input
            aria-label="Cari fitur atau informasi"
            placeholder="Cari fitur atau informasi..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setQuery("");
            }}
          />
          {query && (
            <div className="dashboard-search-results">
              {shortcuts
                .filter(([label]) =>
                  label.toLowerCase().includes(query.toLowerCase()),
                )
                .map(([label, to, Icon]) => (
                  <Link key={to} to={to} onClick={() => setQuery("")}>
                    <Icon size={17} />
                    {label}
                    <ArrowUpRight size={14} />
                  </Link>
                ))}
              {!shortcuts.some(([label]) =>
                label.toLowerCase().includes(query.toLowerCase()),
              ) && <p>Fitur tidak ditemukan.</p>}
            </div>
          )}
        </div>
        <div className="dashboard-toolbar-actions">
          <button
            onClick={() => triggerAppTour()}
            title="Panduan aplikasi"
            aria-label="Panduan aplikasi"
          >
            <Compass size={20} />
          </button>
          <Link
            to="/settings"
            className="dashboard-account"
            aria-label="Pengaturan akun"
          >
            <span>{greetingName.slice(0, 1).toUpperCase()}</span>
            <ChevronDown size={15} />
          </Link>
        </div>
      </div>
      {isDemo && (
        <div className="dashboard-demo">
          Akun demo <span>Denah dan catatan tersimpan di browser ini.</span>
          <Link to="/register">
            Buat akun <ArrowUpRight size={12} />
          </Link>
        </div>
      )}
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
              <div
                className="dashboard-demo-modes"
                role="group"
                aria-label="Mode suasana kebun"
              >
                {(
                  [
                    { id: "auto", label: "Auto", Icon: Clock },
                    { id: "pagi", label: "Pagi", Icon: Sunrise },
                    { id: "siang", label: "Siang", Icon: Sun },
                    { id: "sore", label: "Sore", Icon: Sunset },
                    { id: "malam", label: "Malam", Icon: Moon },
                    { id: "hujan", label: "Hujan", Icon: CloudRain },
                    { id: "petir", label: "Petir", Icon: CloudLightning },
                  ] as const
                ).map(({ id, label, Icon }) => {
                  const isActive = gardenDemoMode === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setGardenDemoMode(id)}
                      aria-pressed={isActive}
                      title={
                        id === "auto"
                          ? "Otomatis mengikuti waktu lokal & cuaca BMKG"
                          : `Mode demo: ${label}`
                      }
                      className={`dashboard-demo-pill${isActive ? " is-active" : ""}${id === "petir" ? " is-storm" : ""}`}
                    >
                      <Icon size={12.5} aria-hidden="true" />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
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
          <label>
            <MapPin size={13} />
            <select
              aria-label="Pilih kebun"
              value={selectedFarmId}
              onChange={(e) => setSelectedFarmId(e.target.value)}
            >
              <option value="all">Semua kebun</option>
              {farms.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <span>Ringkasan pemeriksaan tersimpan</span>
      </div>
      <div className="dashboard-stat-grid" data-tour="dashboard-metrics">
        {[
          {
            label: "Total Diagnosis",
            value: stats.total,
            Icon: Leaf,
            kind: "total",
            to: "/history",
          },
          {
            label: "Daun Sehat",
            value: stats.healthy,
            Icon: ShieldCheck,
            kind: "healthy",
            to: "/history",
          },
          {
            label: "Gejala Terdeteksi",
            value: stats.suspected,
            Icon: TriangleAlert,
            kind: "warning",
            to: "/history",
          },
          {
            label: "Risiko Cuaca",
            value: risk
              ? risk.level[0]!.toUpperCase() + risk.level.slice(1)
              : "Belum ada",
            Icon: ShieldCheck,
            kind: "risk",
            to: "/weather",
          },
        ].map(({ label, value, Icon, kind, to }) => (
          <Link
            className={"dashboard-stat " + kind}
            to={to}
            key={label}
            data-bento
          >
            <Icon size={25} strokeWidth={1.8} />
            <p>{label}</p>
            <strong>
              {!accountReady && kind !== "risk" ? "Memuat…" : value}
            </strong>
            {kind === "risk" ? (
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
            ) : (
              <svg
                className="dashboard-spark"
                viewBox="0 0 200 50"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path
                  d={days
                    .map((d, i) => {
                      const n =
                        kind === "total"
                          ? d.healthy + d.suspected
                          : kind === "healthy"
                            ? d.healthy
                            : d.suspected;
                      return (
                        (i ? "L" : "M") +
                        (i * 200) / (period - 1) +
                        "," +
                        (46 - (n / peak) * 36)
                      );
                    })
                    .join(" ")}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.3"
                />
              </svg>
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
            <select
              aria-label="Periode tren diagnosis"
              value={period}
              onChange={(e) => setPeriod(+e.target.value)}
            >
              <option value={7}>7 hari terakhir</option>
              <option value={14}>14 hari terakhir</option>
            </select>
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
    </div>
  );
}
