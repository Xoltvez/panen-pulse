import {
  Component,
  lazy,
  Suspense,
  useEffect,
  useLayoutEffect,
  type ReactNode,
} from "react";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import { motion } from "framer-motion";
import { AuthProvider } from "@/hooks/AuthProvider";
import { useAuth } from "@/hooks/useAuth";
import { PersistentAppChrome } from "@/components/layout/AppShell";
import {
  PUBLIC_NAV_LINKS,
  PublicNavbar,
} from "@/components/layout/PublicNavbar";
import { AdminShell } from "@/components/layout/AdminShell";
import { SuperAdminShell } from "@/components/layout/SuperAdminShell";
import { SiteTelemetryTracker } from "@/components/layout/SiteTelemetryTracker";
import {
  applyDashboardThemeToDocument,
  loadUserPreferences,
  USER_PREFERENCES_CHANGE_EVENT,
} from "@/services/userPreferences";

/**
 * Retries lazy chunk imports once and recovers cleanly from stale hashed chunks after deploys.
 */
async function retryImport<T>(
  importer: () => Promise<T>,
  chunkKey: string,
): Promise<T> {
  try {
    const mod = await importer();
    if (typeof window !== "undefined") {
      window.sessionStorage.removeItem(`pp_chunk_reload_${chunkKey}`);
    }
    return mod;
  } catch (firstErr) {
    try {
      await new Promise((r) => window.setTimeout(r, 250));
      return await importer();
    } catch {
      if (typeof window !== "undefined") {
        const guardKey = `pp_chunk_reload_${chunkKey}`;
        if (!window.sessionStorage.getItem(guardKey)) {
          window.sessionStorage.setItem(guardKey, "1");
          window.location.reload();
          return new Promise<T>(() => {});
        }
      }
      throw firstErr;
    }
  }
}

const LandingPage = lazy(() =>
  retryImport(
    () =>
      import("@/pages/LandingPage").then((m) => ({ default: m.LandingPage })),
    "landing",
  ),
);
const AuthPage = lazy(() =>
  retryImport(
    () => import("@/pages/AuthPage").then((m) => ({ default: m.AuthPage })),
    "auth",
  ),
);
const DashboardPage = lazy(() =>
  retryImport(
    () =>
      import("@/pages/DashboardPage").then((m) => ({
        default: m.DashboardPage,
      })),
    "dashboard",
  ),
);
const DiagnosisPage = lazy(() =>
  retryImport(
    () =>
      import("@/pages/DiagnosisPage").then((m) => ({
        default: m.DiagnosisPage,
      })),
    "diagnosis",
  ),
);
const DiseasesPage = lazy(() =>
  retryImport(
    () =>
      import("@/pages/DiseasesPage").then((m) => ({ default: m.DiseasesPage })),
    "diseases",
  ),
);
const EducationPage = lazy(() =>
  retryImport(
    () =>
      import("@/pages/EducationPage").then((m) => ({
        default: m.EducationPage,
      })),
    "education",
  ),
);
const WeatherPage = lazy(() =>
  retryImport(
    () =>
      import("@/pages/WeatherPage").then((m) => ({ default: m.WeatherPage })),
    "weather",
  ),
);
const FarmsPage = lazy(() =>
  retryImport(
    () => import("@/pages/FarmsPage").then((m) => ({ default: m.FarmsPage })),
    "farms",
  ),
);
const PlantsPage = lazy(() =>
  retryImport(
    () => import("@/pages/PlantsPage").then((m) => ({ default: m.PlantsPage })),
    "plants",
  ),
);
const HistoryPage = lazy(() =>
  retryImport(
    () =>
      import("@/pages/HistoryPage").then((m) => ({ default: m.HistoryPage })),
    "history",
  ),
);
const InsightsPage = lazy(() =>
  retryImport(
    () =>
      import("@/pages/InsightsPage").then((m) => ({ default: m.InsightsPage })),
    "insights",
  ),
);
const SettingsPage = lazy(() =>
  retryImport(
    () =>
      import("@/pages/SettingsPage").then((m) => ({ default: m.SettingsPage })),
    "settings",
  ),
);
const AdminPage = lazy(() =>
  retryImport(
    () =>
      import('@/pages/AdminPage').then((m) => ({ default: m.AdminPage })),
    'admin'
  )
);
const AdminAccessGate = lazy(() =>
  retryImport(
    () =>
      import('@/pages/AdminPage').then((m) => ({
        default: m.AdminAccessGate,
      })),
    'admin-gate'
  )
);
const SuperAdminPage = lazy(() =>
  retryImport(
    () =>
      import('@/pages/SuperAdminPage').then((m) => ({
        default: m.SuperAdminPage,
      })),
    'super-admin'
  )
);
const SuperAdminAccessGate = lazy(() =>
  retryImport(
    () =>
      import('@/pages/SuperAdminPage').then((m) => ({
        default: m.SuperAdminAccessGate,
      })),
    'super-admin-gate'
  )
);

const SolusiPage = lazy(() =>
  retryImport(
    () =>
      import('@/pages/PublicInfoPages').then((m) => ({ default: m.SolusiPage })),
    'public-solusi'
  )
);
const CaraKerjaPage = lazy(() =>
  retryImport(
    () =>
      import('@/pages/PublicInfoPages').then((m) => ({ default: m.CaraKerjaPage })),
    'public-cara-kerja'
  )
);
const InfoPenyakitPage = lazy(() =>
  retryImport(
    () =>
      import('@/pages/PublicInfoPages').then((m) => ({ default: m.InfoPenyakitPage })),
    'public-info-penyakit'
  )
);
const EdukasiPage = lazy(() =>
  retryImport(
    () =>
      import('@/pages/PublicInfoPages').then((m) => ({ default: m.EdukasiPage })),
    'public-edukasi'
  )
);
const CuacaPage = lazy(() =>
  retryImport(
    () =>
      import('@/pages/PublicInfoPages').then((m) => ({ default: m.CuacaPage })),
    'public-cuaca'
  )
);
const TentangPage = lazy(() =>
  retryImport(
    () =>
      import('@/pages/PublicTrustPages').then((m) => ({
        default: m.TentangPage,
      })),
    'public-tentang'
  )
);
const KebijakanPrivasiPage = lazy(() =>
  retryImport(
    () =>
      import('@/pages/PublicTrustPages').then((m) => ({
        default: m.KebijakanPrivasiPage,
      })),
    'public-privasi'
  )
);
const SyaratKetentuanPage = lazy(() =>
  retryImport(
    () =>
      import('@/pages/PublicTrustPages').then((m) => ({
        default: m.SyaratKetentuanPage,
      })),
    'public-syarat'
  )
);
const BantuanPage = lazy(() =>
  retryImport(
    () =>
      import('@/pages/PublicTrustPages').then((m) => ({
        default: m.BantuanPage,
      })),
    'public-bantuan'
  )
);
const NotFoundPage = lazy(() =>
  retryImport(
    () =>
      import('@/pages/PublicTrustPages').then((m) => ({
        default: m.NotFoundPage,
      })),
    'public-404'
  )
);

const FARMER_CHROME_PREFIXES = [
  "/dashboard",
  "/diagnosis",
  "/diseases",
  "/education",
  "/weather",
  "/farms",
  "/plants",
  "/history",
  "/insights",
  "/settings",
];

const AUTH_ONLY_PATHS = new Set([
  "/login",
  "/register",
  "/forgot-password",
  "/admin/login",
  "/super-admin/login",
]);

/** Public site pages (including trust/legal & 404) that share the persistent navbar. */
function isPublicSitePath(pathname: string) {
  const normalized = pathname.replace(/\/+$/, "") || "/";
  if (AUTH_ONLY_PATHS.has(normalized)) return false;
  return (
    PUBLIC_NAV_LINKS.some((link) => link.to === normalized) ||
    normalized === "/tentang" ||
    normalized === "/kebijakan-privasi" ||
    normalized === "/syarat-ketentuan" ||
    normalized === "/bantuan" ||
    !FARMER_CHROME_PREFIXES.some(
      (prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`),
    )
  );
}

function RouteFallback() {
  return (
    <div role="status" aria-live="polite" className="min-h-[60vh] space-y-5 bg-[#F3F4F1] py-2">
      <span className="sr-only">Menyiapkan halaman...</span>
      <div aria-hidden="true" className="space-y-3 motion-safe:animate-pulse">
        <div className="h-7 w-3/5 max-w-80 rounded-xl bg-[#DDE6DC]" />
        <div className="h-4 w-4/5 max-w-lg rounded-lg bg-[#E6EBE3]" />
        <div className="grid gap-4 pt-3 sm:grid-cols-2">
          <div className="h-56 rounded-3xl border border-[#E6E8E3] bg-white" />
          <div className="h-56 rounded-3xl border border-[#E6E8E3] bg-white" />
        </div>
      </div>
    </div>
  );
}

function PublicRouteFallback() {
  return (
    <div className="mx-auto max-w-7xl px-4 pt-24 sm:px-6 lg:px-8">
      <RouteFallback />
    </div>
  );
}

interface RouteErrorBoundaryProps {
  resetKey: string;
  children: ReactNode;
}

interface RouteErrorBoundaryState {
  hasError: boolean;
}

class RouteErrorBoundary extends Component<
  RouteErrorBoundaryProps,
  RouteErrorBoundaryState
> {
  state: RouteErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): RouteErrorBoundaryState {
    return { hasError: true };
  }

  componentDidUpdate(prevProps: RouteErrorBoundaryProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false });
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-[65vh] items-center justify-center bg-[#F3F4F1] p-6">
          <div className="max-w-md rounded-3xl border border-[#DCE5DA] bg-white p-6 text-center shadow-sm">
            <h2 className="font-display text-lg font-semibold text-[#18231D]">
              Halaman gagal dimuat
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[#5E6D64]">
              Terjadi kendala sementara saat membuka halaman ini. Muat ulang
              untuk melanjutkan dengan aman.
            </p>
            <div className="mt-4 flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="rounded-full bg-[#174C38] px-4 py-2 text-xs font-semibold text-white hover:bg-[#123D2D] cursor-pointer"
              >
                Muat Ulang Halaman
              </button>
              <button
                type="button"
                onClick={() => {
                  this.setState({ hasError: false });
                  window.location.assign("/");
                }}
                className="rounded-full border border-[#DCE5DA] bg-[#F7FAF6] px-4 py-2 text-xs font-semibold text-[#18231D] hover:bg-white cursor-pointer"
              >
                Ke Beranda
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function AppRoutes() {
  const location = useLocation();
  const { isAdmin, isSuperAdmin, isLoading: authLoading } = useAuth();
  const isSuperAdminLoginRoute = location.pathname === "/super-admin/login";
  const isAdminLoginRoute = location.pathname === "/admin/login";
  const isSuperAdminRoute =
    !isSuperAdminLoginRoute &&
    (location.pathname === "/super-admin" ||
      location.pathname.startsWith("/super-admin/"));
  const isAdminRoute =
    !isAdminLoginRoute &&
    (location.pathname === "/admin" || location.pathname.startsWith("/admin/"));
  const isFarmerChromeRoute = FARMER_CHROME_PREFIXES.some(
    (prefix) =>
      location.pathname === prefix ||
      location.pathname.startsWith(`${prefix}/`),
  );
  const isPublicSiteRoute = isPublicSitePath(location.pathname);
  const isThemedDashboardRoute =
    isSuperAdminRoute || isAdminRoute || isFarmerChromeRoute;

  useLayoutEffect(() => {
    const syncTheme = () => {
      const wantsDark = loadUserPreferences().dashboardTheme === "dark";
      applyDashboardThemeToDocument(isThemedDashboardRoute && wantsDark);
    };

    syncTheme();
    window.addEventListener(USER_PREFERENCES_CHANGE_EVENT, syncTheme);
    window.addEventListener("storage", syncTheme);
    return () => {
      window.removeEventListener(USER_PREFERENCES_CHANGE_EVENT, syncTheme);
      window.removeEventListener("storage", syncTheme);
    };
  }, [isThemedDashboardRoute]);

  // Before paint, so the incoming page never flashes at the previous page's scroll position
  useLayoutEffect(() => {
    if (!location.hash) {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    }
  }, [location.pathname, location.hash]);

  // Fetch the other public pages ahead of time so navbar clicks switch without waiting
  useEffect(() => {
    if (!isPublicSiteRoute) return;
    const { connection } = navigator as Navigator & {
      connection?: { saveData?: boolean };
    };
    if (connection?.saveData) return;
    const timer = window.setTimeout(() => {
      // A failed prefetch is harmless: the lazy route retries on navigation
      import("@/pages/PublicInfoPages").catch(() => {});
      import("@/pages/LandingPage").catch(() => {});
    }, 800);
    return () => window.clearTimeout(timer);
  }, [isPublicSiteRoute]);

  // Dedicated Super Admin Portal (isolated from Farmer & Dinas/PPL Portals)
  if (isSuperAdminRoute) {
    if (authLoading) {
      return <RouteFallback />;
    }
    if (!isSuperAdmin) {
      return (
        <RouteErrorBoundary resetKey={location.pathname}>
          <Suspense fallback={<RouteFallback />}>
            <SuperAdminAccessGate />
          </Suspense>
        </RouteErrorBoundary>
      );
    }

    return (
      <SuperAdminShell>
        <RouteErrorBoundary resetKey={location.pathname}>
          <Suspense fallback={<RouteFallback />}>
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16, ease: "easeOut" }}
              className="w-full min-w-0 overflow-x-clip"
            >
              <Routes location={location}>
                <Route
                  path="/super-admin"
                  element={<SuperAdminPage section="overview" />}
                />
                <Route
                  path="/super-admin/map"
                  element={<SuperAdminPage section="map" />}
                />
                <Route
                  path="/super-admin/analytics"
                  element={<SuperAdminPage section="analytics" />}
                />
                <Route
                  path="/super-admin/users"
                  element={<SuperAdminPage section="users" />}
                />
                <Route
                  path="/super-admin/models"
                  element={<SuperAdminPage section="models" />}
                />
                <Route
                  path="/super-admin/audit"
                  element={<SuperAdminPage section="audit" />}
                />
                <Route
                  path="/super-admin/settings"
                  element={<SuperAdminPage section="settings" />}
                />
                <Route
                  path="*"
                  element={<Navigate to="/super-admin" replace />}
                />
              </Routes>
            </motion.div>
          </Suspense>
        </RouteErrorBoundary>
      </SuperAdminShell>
    );
  }

  // Dedicated Dinas / Badan Pertanian & PPL Portal
  if (isAdminRoute) {
    if (authLoading) {
      return <RouteFallback />;
    }
    if (!isAdmin) {
      return (
        <RouteErrorBoundary resetKey={location.pathname}>
          <Suspense fallback={<RouteFallback />}>
            <AdminAccessGate />
          </Suspense>
        </RouteErrorBoundary>
      );
    }

    return (
      <AdminShell>
        <RouteErrorBoundary resetKey={location.pathname}>
          <Suspense fallback={<RouteFallback />}>
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16, ease: "easeOut" }}
              className="w-full min-w-0 flex-1 min-h-0 flex flex-col overflow-x-clip"
            >
              <Routes location={location}>
                <Route path="/admin" element={<AdminPage section="overview" />} />
                <Route path="/admin/map" element={<AdminPage section="map" />} />
                <Route path="/admin/cctv" element={<AdminPage section="cctv" />} />
                <Route
                  path="/admin/farms"
                  element={<AdminPage section="farms" />}
                />
                <Route
                  path="/admin/curation"
                  element={<AdminPage section="curation" />}
                />
                <Route
                  path="/admin/alerts"
                  element={<AdminPage section="alerts" />}
                />
                <Route
                  path="/admin/diseases"
                  element={<AdminPage section="diseases" />}
                />
                <Route
                  path="/admin/reports"
                  element={<AdminPage section="reports" />}
                />
                <Route
                  path="/admin/settings"
                  element={<AdminPage section="settings" />}
                />
                <Route path="*" element={<Navigate to="/admin" replace />} />
              </Routes>
            </motion.div>
          </Suspense>
        </RouteErrorBoundary>
      </AdminShell>
    );
  }

  if (!isFarmerChromeRoute) {
    return (
      <>
        {isPublicSiteRoute && <PublicNavbar />}
        <RouteErrorBoundary resetKey={location.pathname}>
          <Suspense
            fallback={
              isPublicSiteRoute ? <PublicRouteFallback /> : <RouteFallback />
            }
          >
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.16, ease: "easeOut" }}
            >
              <Routes location={location}>
                <Route path="/" element={<LandingPage />} />
                <Route path="/solusi" element={<SolusiPage />} />
                <Route path="/cara-kerja" element={<CaraKerjaPage />} />
                <Route path="/info-penyakit" element={<InfoPenyakitPage />} />
                <Route path="/edukasi" element={<EdukasiPage />} />
                <Route path="/cuaca" element={<CuacaPage />} />
                <Route path="/tentang" element={<TentangPage />} />
                <Route
                  path="/kebijakan-privasi"
                  element={<KebijakanPrivasiPage />}
                />
                <Route
                  path="/syarat-ketentuan"
                  element={<SyaratKetentuanPage />}
                />
                <Route path="/bantuan" element={<BantuanPage />} />
                <Route
                  path="/login"
                  element={<AuthPage mode="login" portal="farmer" />}
                />
                <Route
                  path="/admin/login"
                  element={<AuthPage mode="login" portal="admin" />}
                />
                <Route
                  path="/super-admin/login"
                  element={<AuthPage mode="login" portal="super_admin" />}
                />
                <Route
                  path="/register"
                  element={<AuthPage mode="register" portal="farmer" />}
                />
                <Route
                  path="/forgot-password"
                  element={<AuthPage mode="forgot" />}
                />
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </motion.div>
          </Suspense>
        </RouteErrorBoundary>
      </>
    );
  }

  // Strict 3-role isolation: non-farmer accounts stay in their dedicated portal
  if (!authLoading && isSuperAdmin) {
    return <Navigate to="/super-admin" replace />;
  }
  if (!authLoading && isAdmin) {
    return <Navigate to="/admin" replace />;
  }

  return (
    <PersistentAppChrome>
      <RouteErrorBoundary resetKey={location.pathname}>
        <Suspense fallback={<RouteFallback />}>
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16, ease: "easeOut" }}
            className="w-full min-w-0 overflow-x-clip"
          >
            <Routes location={location}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/diagnosis" element={<DiagnosisPage />} />
              <Route path="/diseases" element={<DiseasesPage />} />
              <Route path="/education" element={<EducationPage />} />
              <Route path="/weather" element={<WeatherPage />} />
              <Route path="/farms" element={<FarmsPage />} />
              <Route path="/plants" element={<PlantsPage />} />
              <Route path="/history" element={<HistoryPage />} />
              <Route path="/insights" element={<InsightsPage />} />
              <Route path="/settings" element={<SettingsPage />} />
            </Routes>
          </motion.div>
        </Suspense>
      </RouteErrorBoundary>
    </PersistentAppChrome>
  );
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <SiteTelemetryTracker />
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
