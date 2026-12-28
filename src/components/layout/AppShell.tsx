import "./appChrome.css";
import { prefetchPortalRoute } from "@/lib/portalRoutes";
import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { LayoutGroup, motion } from "framer-motion";
import {
  LayoutGrid,
  ScanLine,
  Sprout,
  Leaf,
  CloudSun,
  History,
  BarChart3,
  BookOpen,
  GraduationCap,
  Settings,
  LogOut,
  User,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Compass,
  Search,
} from "lucide-react";
import { BrandLogo } from "./BrandLogo";
import { FarmerGlobalSearch } from "./FarmerGlobalSearch";
import { Button } from "@/components/ui/Button";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { ResponsiveModal } from "@/components/ui/ResponsiveModal";
import { DashboardTourOverlay } from "@/components/dashboard/DashboardTourOverlay";
import { APP_TOUR_START_EVENT, triggerAppTour } from "@/lib/appTour";
import { resolveUserAvatarUrl, resolveUserDisplayName } from "@/lib/userAvatar";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutGrid;
  activeBadge: string;
  activeText: string;
  mobileBg: string;
  mobileAccent: string;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

const NAV_SECTIONS: NavSection[] = [
  {
    title: "Menu Utama",
    items: [
      {
        to: "/dashboard",
        label: "Dashboard",
        icon: LayoutGrid,
        activeBadge: "bg-[#B8E986]/22 text-[#B8E986]",
        activeText: "text-[#B8E986]",
        mobileBg: "bg-[#EAF4EE]",
        mobileAccent: "text-[#174C38]",
      },
      {
        to: "/diagnosis",
        label: "AI Diagnosis",
        icon: ScanLine,
        activeBadge: "bg-[#B8E986]/22 text-[#B8E986]",
        activeText: "text-[#B8E986]",
        mobileBg: "bg-[#E6F7EE]",
        mobileAccent: "text-[#1D9A5C]",
      },
      {
        to: "/farms",
        label: "Kebun Saya",
        icon: Sprout,
        activeBadge: "bg-[#B8E986]/22 text-[#B8E986]",
        activeText: "text-[#B8E986]",
        mobileBg: "bg-[#E6F7EE]",
        mobileAccent: "text-[#174C38]",
      },
      {
        to: "/plants",
        label: "Data Tanaman",
        icon: Leaf,
        activeBadge: "bg-[#B8E986]/22 text-[#B8E986]",
        activeText: "text-[#B8E986]",
        mobileBg: "bg-[#ECFDF5]",
        mobileAccent: "text-[#1D9A5C]",
      },
    ],
  },
  {
    title: "Pantau & Data",
    items: [
      {
        to: "/weather",
        label: "Cuaca",
        icon: CloudSun,
        activeBadge: "bg-[#B8E986]/22 text-[#B8E986]",
        activeText: "text-[#B8E986]",
        mobileBg: "bg-[#E6F7EE]",
        mobileAccent: "text-[#174C38]",
      },
      {
        to: "/history",
        label: "Riwayat",
        icon: History,
        activeBadge: "bg-[#B8E986]/22 text-[#B8E986]",
        activeText: "text-[#B8E986]",
        mobileBg: "bg-[#E6F7EE]",
        mobileAccent: "text-[#174C38]",
      },
      {
        to: "/insights",
        label: "Analitik",
        icon: BarChart3,
        activeBadge: "bg-[#B8E986]/22 text-[#B8E986]",
        activeText: "text-[#B8E986]",
        mobileBg: "bg-[#E6F7EE]",
        mobileAccent: "text-[#174C38]",
      },
    ],
  },
  {
    title: "Panduan & Edukasi",
    items: [
      {
        to: "/diseases",
        label: "Info Penyakit",
        icon: BookOpen,
        activeBadge: "bg-[#B8E986]/22 text-[#B8E986]",
        activeText: "text-[#B8E986]",
        mobileBg: "bg-[#E6F7EE]",
        mobileAccent: "text-[#174C38]",
      },
      {
        to: "/education",
        label: "Edukasi",
        icon: GraduationCap,
        activeBadge: "bg-[#B8E986]/22 text-[#B8E986]",
        activeText: "text-[#B8E986]",
        mobileBg: "bg-[#E6F7EE]",
        mobileAccent: "text-[#174C38]",
      },
    ],
  },
];

const SPRING_SLIDE = {
  type: "spring" as const,
  stiffness: 430,
  damping: 33,
};

function isRouteMatch(pathname: string, to: string): boolean {
  return pathname === to || pathname.startsWith(`${to}/`);
}

function SidebarChromeFrame({ children }: { children: ReactNode }) {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [expanded, setExpanded] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [appTourOpen, setAppTourOpen] = useState(false);
  const [pressedBottomBtn, setPressedBottomBtn] = useState<
    "expand" | "auth" | null
  >(null);

  useEffect(() => {
    const handleStartTour = () => {
      setMobileMenuOpen(false);
      setAppTourOpen(true);
    };
    window.addEventListener(APP_TOUR_START_EVENT, handleStartTour);
    return () => {
      window.removeEventListener(APP_TOUR_START_EVENT, handleStartTour);
    };
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  const triggerBottomFlash = (key: "expand" | "auth") => {
    setPressedBottomBtn(key);
    window.setTimeout(() => {
      setPressedBottomBtn((cur) => (cur === key ? null : cur));
    }, 360);
  };

  const handleToggleExpand = () => {
    triggerBottomFlash("expand");
    setExpanded((prev) => !prev);
  };

  const handleRequestSignOut = () => {
    triggerBottomFlash("auth");
    setMobileMenuOpen(false);
    setLogoutConfirmOpen(true);
  };

  const handleConfirmSignOut = () => {
    setLogoutConfirmOpen(false);
    navigate("/", { replace: true });
    void signOut();
  };

  const isSettingsActive = isRouteMatch(pathname, "/settings");
  const isLoginActive =
    isRouteMatch(pathname, "/login") || pressedBottomBtn === "auth";
  const greetingName = resolveUserDisplayName(user, "Petani");
  const avatarUrl = resolveUserAvatarUrl(user);

  return (
    <LayoutGroup id="panenpulse-shell-nav">
      <div className="sage-app min-h-screen w-full overflow-x-clip bg-[#F3F4F1] text-[#18231D]">
        {/* Desktop iOS-style Slim / Expandable Sidebar */}
        <aside
          data-expanded={expanded}
          data-tour="nav-sidebar"
          className={cn(
            "hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:flex-col border-r border-[#E6E8E3] bg-[#F8F9F7] transition-all duration-200 ease-out",
            expanded ? "lg:w-[256px]" : "lg:w-[76px]",
          )}
        >
          {/* Edge-mounted Circular Collapse / Expand Button (attached on right sidebar border) */}
          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            onClick={handleToggleExpand}
            title={expanded ? "Ciutkan navigasi" : "Perluas navigasi"}
            aria-label={expanded ? "Ciutkan navigasi" : "Perluas navigasi"}
            className="absolute -right-3.5 top-5 z-40 flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#F3F4F1] bg-[#174C38] text-white shadow-[0_4px_12px_rgba(23,76,56,0.28)] hover:bg-[#174C38] transition-colors cursor-pointer"
          >
            {expanded ? (
              <ChevronLeft className="h-3.5 w-3.5 stroke-[2.5]" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5 stroke-[2.5]" />
            )}
          </motion.button>

          <div
            className={cn(
              "flex h-[68px] items-center border-b border-[#E6E8E3]/80 px-4",
              expanded ? "justify-start" : "justify-center",
            )}
          >
            <BrandLogo
              to="/"
              compact={!expanded}
              className="min-w-0"
            />
          </div>

          <nav
            aria-label="Navigasi Utama"
            className="flex-1 flex flex-col gap-3 px-3 py-3 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {NAV_SECTIONS.map((section, sectionIdx) => (
              <div key={section.title} className="flex flex-col gap-0.5">
                {expanded ? (
                  <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-[0.07em] text-[#8E9A93] select-none">
                    {section.title}
                  </p>
                ) : (
                  sectionIdx > 0 && (
                    <div
                      aria-hidden="true"
                      className="mx-auto my-0.5 h-px w-7 bg-[#E2E6DF]"
                    />
                  )
                )}

                {section.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = isRouteMatch(pathname, item.to);
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
              onPointerEnter={() => prefetchPortalRoute(item.to)}
              onFocus={() => prefetchPortalRoute(item.to)}
              onTouchStart={() => prefetchPortalRoute(item.to)}
                      data-tour={`nav-${item.to.replace("/", "")}`}
                      title={item.label}
                      aria-label={item.label}
                      aria-current={isActive ? "page" : undefined}
                      className={cn(
                        "group relative flex items-center rounded-[13px] transition-colors duration-200",
                        expanded
                          ? "gap-3 px-3 py-2 text-sm font-medium"
                          : "h-10.5 w-10.5 mx-auto justify-center",
                        isActive
                          ? "text-white"
                          : "text-[#7C867F] hover:bg-[#EAECE7]/80 hover:text-[#3C4640]",
                      )}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="desktop-sidebar-active-pill"
                          transition={SPRING_SLIDE}
                          className="absolute inset-0 rounded-[13px] bg-[#174C38] shadow-[0_4px_12px_rgba(23,76,56,0.2)]"
                        />
                      )}
                      <motion.span
                        animate={{ scale: isActive ? 1.05 : 1 }}
                        whileTap={{ scale: 0.92 }}
                        transition={SPRING_SLIDE}
                        className={cn(
                          "relative z-10 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors duration-200",
                          isActive ? item.activeBadge : "bg-transparent",
                        )}
                      >
                        <Icon
                          className={cn(
                            "h-[18px] w-[18px] transition-colors duration-200",
                            isActive
                              ? item.activeText
                              : "text-[#7C867F] group-hover:text-[#3C4640]",
                          )}
                        />
                      </motion.span>
                      {expanded && (
                        <span className="relative z-10 truncate">
                          {item.label}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            ))}
          </nav>


          {/* Bottom Sidebar Controls · Pure Grey at Rest, Colored + Animated When Clicked/Active */}
          <div className="border-t border-[#E6E8E3] px-3 py-2.5 space-y-1">
            <Link
              to="/settings"
              data-tour="nav-settings"
              title="Pengaturan"
              aria-label="Pengaturan"
              aria-current={isSettingsActive ? "page" : undefined}
              className={cn(
                "group relative flex items-center rounded-[13px] transition-colors duration-200",
                expanded
                  ? "gap-3 px-3 py-2 text-sm font-medium"
                  : "h-10.5 w-10.5 mx-auto justify-center",
                isSettingsActive
                  ? "text-white"
                  : "text-[#7C867F] hover:bg-[#EAECE7]/80 hover:text-[#3C4640]",
              )}
            >
              {isSettingsActive && (
                <motion.span
                  layoutId="desktop-sidebar-active-pill"
                  transition={SPRING_SLIDE}
                  className="absolute inset-0 rounded-[13px] bg-[#174C38] shadow-[0_4px_12px_rgba(23,76,56,0.2)]"
                />
              )}
              <motion.span
                animate={{
                  scale: isSettingsActive ? 1.05 : 1,
                  rotate: isSettingsActive ? 45 : 0,
                }}
                whileTap={{ scale: 0.92 }}
                transition={SPRING_SLIDE}
                className={cn(
                  "relative z-10 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors duration-200",
                  isSettingsActive
                    ? "bg-[#B8E986]/22 text-[#B8E986]"
                    : "bg-transparent",
                )}
              >
                <Settings
                  className={cn(
                    "h-[18px] w-[18px] transition-colors duration-200",
                    isSettingsActive
                      ? "text-[#B8E986]"
                      : "text-[#7C867F] group-hover:text-[#3C4640]",
                  )}
                />
              </motion.span>
              {expanded && (
                <span className="relative z-10 truncate">Pengaturan</span>
              )}
            </Link>

            {user ? (
              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={handleRequestSignOut}
                title={`Keluar (${user.email ?? "Akun"})`}
                aria-label="Keluar dari akun"
                className={cn(
                  "group flex items-center rounded-[13px] transition-colors duration-200 cursor-pointer",
                  expanded
                    ? "w-full gap-3 px-3 py-2 text-sm font-medium"
                    : "h-10.5 w-10.5 mx-auto justify-center",
                  pressedBottomBtn === "auth"
                    ? "bg-[#FDECEC] text-[#DC2626]"
                    : "text-[#7C867F] hover:bg-[#EAECE7] hover:text-[#3C4640]",
                )}
              >
                <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg">
                  <LogOut className="h-[18px] w-[18px]" />
                </span>
                {expanded && <span className="truncate">Keluar</span>}
              </motion.button>
            ) : (
              <Link
                to="/login"
                onClick={() => triggerBottomFlash("auth")}
                title="Masuk ke Akun"
                aria-label="Masuk ke Akun"
                className={cn(
                  "group flex items-center rounded-[13px] transition-all duration-200 active:scale-95",
                  expanded
                    ? "gap-3 px-3 py-2 text-sm font-medium"
                    : "h-10.5 w-10.5 mx-auto justify-center",
                  isLoginActive
                    ? "bg-[#174C38] text-[#B8E986] shadow-[0_4px_12px_rgba(23,76,56,0.22)]"
                    : "text-[#7C867F] hover:bg-[#EAECE7] hover:text-[#3C4640]",
                )}
              >
                <motion.span
                  whileTap={{ scale: 0.9 }}
                  className={cn(
                    "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors duration-200",
                    isLoginActive ? "bg-[#1D9A5C]/25 text-[#B8E986]" : "",
                  )}
                >
                  <User className="h-[18px] w-[18px]" />
                </motion.span>
                {expanded && <span>Masuk</span>}
              </Link>
            )}
          </div>
        </aside>

        {/* Mobile Top Header */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-white/80 bg-white/84 px-4 shadow-[0_4px_20px_rgba(16,36,26,0.06)] backdrop-blur-xl lg:hidden">
          <BrandLogo to="/" />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setMobileSearchOpen(true);
              }}
              aria-label="Cari kebun, tanaman, atau penyakit"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[#CFDAD0] bg-gradient-to-b from-white to-[#F2F6F1] text-[#18231D] shadow-[0_2px_8px_rgba(20,38,28,0.08),inset_0_1px_0_rgba(255,255,255,0.95)] active:scale-95 transition-all cursor-pointer"
            >
              <Search className="h-4 w-4" />
            </button>
            {!user ? (
              <Link
                to="/login"
                className="rounded-full border border-[#CFDAD0] bg-gradient-to-b from-white to-[#F2F6F1] px-4 py-1.5 text-xs font-semibold text-[#18231D] shadow-[0_2px_8px_rgba(20,38,28,0.08),inset_0_1px_0_rgba(255,255,255,0.95)] active:scale-95 active:bg-[#174C38] active:text-white transition-all"
              >
                Masuk
              </Link>
            ) : (
              <Link
                to="/settings"
                className={cn(
                  "flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border transition-all active:scale-95",
                  isSettingsActive
                    ? "border-[#14B8A6]/50 bg-[#E7F6F5] text-[#0D9488] shadow-[0_3px_10px_rgba(13,148,136,0.16),inset_0_1px_0_rgba(255,255,255,0.9)]"
                    : "border-[#CFDAD0] bg-gradient-to-b from-white to-[#F2F6F1] text-[#18231D] shadow-[0_2px_8px_rgba(20,38,28,0.08),inset_0_1px_0_rgba(255,255,255,0.95)]",
                )}
                aria-label="Pengaturan Akun"
              >
                {avatarUrl ? (
                  <UserAvatar
                    src={avatarUrl}
                    name={greetingName}
                    className="h-full w-full"
                    fallbackIcon={<User className="h-4 w-4" />}
                    fallbackClassName="bg-transparent text-current"
                  />
                ) : (
                  <User className="h-4 w-4" />
                )}
              </Link>
            )}
          </div>
        </header>

        {/* Main Canvas */}
        <div
          className={cn(
            "min-w-0 w-full transition-all duration-200 ease-out",
            expanded ? "lg:pl-[256px]" : "lg:pl-[76px]",
          )}
        >
          {/* Desktop Persistent Sticky Top Bar */}
          <header
            data-tour="dashboard-header-actions"
            className="sticky top-0 z-20 hidden h-[68px] w-full items-center border-b border-[#E6E8E3]/80 bg-[#F8F9F7]/92 backdrop-blur-xl lg:flex"
          >
            <div className="mx-auto flex w-full max-w-[1440px] items-center justify-between gap-4 px-6 lg:px-8">
              <FarmerGlobalSearch variant="desktop" />

              <div className="flex shrink-0 items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => triggerAppTour()}
                  title="Panduan tur aplikasi"
                  aria-label="Panduan tur aplikasi"
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-transparent text-[#485E50] transition-colors hover:border-[#DCE3DA] hover:bg-white hover:text-[#174C38] cursor-pointer"
                >
                  <Compass className="h-[19px] w-[19px]" />
                </button>

                {user ? (
                  <Link
                    to="/settings"
                    aria-label="Pengaturan profil dan akun"
                    title={`Profil & Pengaturan (${greetingName})`}
                    className={cn(
                      "flex items-center gap-2.5 rounded-full border py-1 pl-1 pr-3 transition-all",
                      isSettingsActive
                        ? "border-[#174C38]/30 bg-[#EAF4EE] text-[#174C38]"
                        : "border-[#E2E7DF] bg-white/90 text-[#18231D] hover:border-[#C5D2C3] hover:bg-white",
                    )}
                  >
                    <UserAvatar
                      src={avatarUrl}
                      name={greetingName}
                      className="h-8 w-8"
                    />
                    <span className="hidden max-w-[140px] truncate text-xs font-semibold xl:inline">
                      {greetingName}
                    </span>
                    <ChevronDown className="h-3.5 w-3.5 text-[#66766D]" />
                  </Link>
                ) : (
                  <Link
                    to="/login"
                    className="inline-flex h-9 items-center gap-2 rounded-full bg-[#174C38] px-4 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#1D7A52]"
                  >
                    <User className="h-3.5 w-3.5" />
                    <span>Masuk</span>
                  </Link>
                )}
              </div>
            </div>
          </header>

          <main className="mx-auto w-full min-w-0 max-w-[1440px] px-4 py-5 pb-28 sm:px-6 lg:px-8 lg:py-6 lg:pb-10">
            {children}
          </main>
        </div>

        <nav
          data-tour="nav-mobile"
          aria-label="Navigasi Mobile"
          className="sage-dock"
        >
          {[
            { to: "/dashboard", label: "Beranda", icon: LayoutGrid },
            { to: "/farms", label: "Kebun", icon: Sprout },
            { to: "/diagnosis", label: "Diagnosis", icon: ScanLine },
            { to: "/weather", label: "Cuaca", icon: CloudSun },
          ].map((item) => (
            <Link
              key={item.to}
              className={item.to === "/diagnosis" ? "dock-diagnosis" : undefined}
              to={item.to}
              onPointerEnter={() => prefetchPortalRoute(item.to)}
              onFocus={() => prefetchPortalRoute(item.to)}
              onTouchStart={() => prefetchPortalRoute(item.to)}
              aria-current={
                isRouteMatch(pathname, item.to) ? "page" : undefined
              }
            >
              <span className={item.to === "/diagnosis" ? "dock-scan-glass" : "dock-icon"}>
                <item.icon size={item.to === "/diagnosis" ? 27 : 21} aria-hidden="true" />
              </span>
              <span>{item.label}</span>
            </Link>
          ))}
          <button
            type="button"
            aria-label="Buka menu profil dan fitur lainnya"
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen(true)}
          >
            <span className="dock-icon">
              <User size={21} aria-hidden="true" />
            </span>
            <span>Lainnya</span>
          </button>
        </nav>

        <ResponsiveModal
          open={mobileSearchOpen}
          onClose={() => setMobileSearchOpen(false)}
          title="Pencarian Cepat"
          subtitle="Cari kebun, tanaman, jenis penyakit, riwayat, atau menu."
        >
          <FarmerGlobalSearch
            variant="mobile"
            autoFocus
            onSelect={() => setMobileSearchOpen(false)}
          />
        </ResponsiveModal>

        <ResponsiveModal
          open={mobileMenuOpen}
          onClose={() => setMobileMenuOpen(false)}
          title="Menu PANENPULSE"
          subtitle="Akses modul kebun, analitik, panduan penyakit, dan pengaturan."
        >
          <div className="grid grid-cols-2 gap-2.5">
            {[
              {
                to: "/farms",
                label: "Kebun Saya",
                icon: Sprout,
                activeBg: "bg-[#E6F7EE] border-[#1D9A5C]/30 text-[#174C38]",
                activeTile: "bg-[#1D9A5C] text-white",
              },
              {
                to: "/plants",
                label: "Data Tanaman",
                icon: Leaf,
                activeBg: "bg-[#ECFDF5] border-[#1D9A5C]/30 text-[#14532D]",
                activeTile: "bg-[#1D9A5C] text-white",
              },
              {
                to: "/insights",
                label: "Analitik",
                icon: BarChart3,
                activeBg: "bg-[#FEF5E6] border-[#D97706]/30 text-[#92400E]",
                activeTile: "bg-[#D97706] text-white",
              },
              {
                to: "/diseases",
                label: "Info Penyakit",
                icon: BookOpen,
                activeBg: "bg-[#FDECEC] border-[#DC2626]/30 text-[#991B1B]",
                activeTile: "bg-[#DC2626] text-white",
              },
              {
                to: "/education",
                label: "Edukasi",
                icon: GraduationCap,
                activeBg: "bg-[#E6F7EE] border-[#1D9A5C]/30 text-[#174C38]",
                activeTile: "bg-[#1D9A5C] text-white",
              },
              {
                to: "/settings",
                label: "Pengaturan",
                icon: Settings,
                activeBg: "bg-[#E7F6F5] border-[#0D9488]/30 text-[#115E59]",
                activeTile: "bg-[#0D9488] text-white",
              },
            ].map((item) => {
              const Icon = item.icon;
              const active = isRouteMatch(pathname, item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
              onPointerEnter={() => prefetchPortalRoute(item.to)}
              onFocus={() => prefetchPortalRoute(item.to)}
              onTouchStart={() => prefetchPortalRoute(item.to)}
                  onClick={() => setMobileMenuOpen(false)}
                  className={cn(
                    "flex items-center gap-3 rounded-2xl border px-3.5 py-3 text-sm font-medium transition-all active:scale-95",
                    active
                      ? `${item.activeBg} shadow-[0_4px_12px_rgba(20,38,28,0.1),inset_0_1px_0_rgba(255,255,255,0.9)]`
                      : "border-[#DCE4DA] bg-gradient-to-b from-white to-[#F4F7F3] text-[#4C5C53] shadow-[0_2px_7px_rgba(20,38,28,0.06),inset_0_1px_0_rgba(255,255,255,0.95)] hover:border-[#BFCFBE] hover:text-[#18231D]",
                  )}
                >
                  <span
                    className={cn(
                      "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition-colors",
                      active ? item.activeTile : "bg-[#EAECE7] text-[#7C867F]",
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>

          <div className="mt-4 border-t border-[#E6E8E3] pt-4">
            {user ? (
              <button
                type="button"
                onClick={handleRequestSignOut}
                className="flex w-full items-center justify-center gap-2 rounded-full border border-[#E6E8E3] bg-[#F6F7F4] py-2.5 text-xs font-semibold text-[#5E6862] active:bg-[#FDECEC] active:text-[#DC2626] transition-colors cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                Keluar ({user.email})
              </button>
            ) : (
              <Link
                to="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="flex w-full items-center justify-center gap-2 rounded-full border border-[#E6E8E3] bg-[#F6F7F4] py-3 text-xs font-semibold text-[#5E6862] active:bg-[#174C38] active:text-white transition-colors"
              >
                <User className="h-4 w-4" />
                Masuk / Daftar Akun Petani
              </Link>
            )}
          </div>
        </ResponsiveModal>

        <ResponsiveModal
          open={logoutConfirmOpen}
          onClose={() => setLogoutConfirmOpen(false)}
          title="Yakin ingin Logout?"
          subtitle={
            user?.email
              ? `Anda akan keluar dari akun ${user.email}.`
              : "Sesi akun Anda akan diakhiri dari perangkat ini."
          }
        >
          <div className="mt-2 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
            <Button
              type="button"
              variant="outline"
              size="md"
              className="rounded-full px-5"
              onClick={() => setLogoutConfirmOpen(false)}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="danger"
              size="md"
              className="rounded-full px-5"
              onClick={handleConfirmSignOut}
              leftIcon={<LogOut className="h-4 w-4" />}
            >
              Ya, Logout
            </Button>
          </div>
        </ResponsiveModal>

        <DashboardTourOverlay
          open={appTourOpen}
          onClose={() => setAppTourOpen(false)}
        />
      </div>
    </LayoutGroup>
  );
}

export function PersistentAppChrome({ children }: { children: ReactNode }) {
  return <SidebarChromeFrame>{children}</SidebarChromeFrame>;
}

export function AppShell({
  title,
  subtitle,
  headerRight,
  compactHeader,
  children,
}: {
  title: string;
  subtitle?: string;
  headerRight?: ReactNode;
  compactHeader?: boolean;
  children: ReactNode;
}) {
  return (
    <>
      <div
        className={
          compactHeader
            ? "mb-3 flex items-center justify-between gap-2 sm:mb-5"
            : "mb-5 sm:mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
        }
      >
        <div className="min-w-0">
          <h1
            className={
              compactHeader
                ? "portal-page-title font-semibold tracking-tight text-[#18231D]"
                : "portal-page-title font-display font-semibold tracking-tight text-[#18231D]"
            }
          >
            {title}
          </h1>
          {subtitle && (
            <p
              className={
                compactHeader
                  ? "portal-page-description mt-1 text-[#52665B]"
                  : "portal-page-description mt-1 text-[#52665B]"
              }
            >
              {subtitle}
            </p>
          )}
        </div>
        {headerRight && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {headerRight}
          </div>
        )}
      </div>

      {children}
    </>
  );
}
