import {
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LayoutGroup, motion } from 'framer-motion';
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
  MoreHorizontal,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { Button } from '@/components/ui/Button';
import { ResponsiveModal } from '@/components/ui/ResponsiveModal';
import { DashboardTourOverlay } from '@/components/dashboard/DashboardTourOverlay';
import { APP_TOUR_START_EVENT } from '@/lib/appTour';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/useAuth';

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
    title: 'Menu Utama',
    items: [
      {
        to: '/dashboard',
        label: 'Dashboard',
        icon: LayoutGrid,
        activeBadge: 'bg-[#B8E986]/22 text-[#B8E986]',
        activeText: 'text-[#B8E986]',
        mobileBg: 'bg-[#EAF4EE]',
        mobileAccent: 'text-[#174C38]',
      },
      {
        to: '/diagnosis',
        label: 'AI Diagnosis',
        icon: ScanLine,
        activeBadge: 'bg-[#B8E986]/22 text-[#B8E986]',
        activeText: 'text-[#B8E986]',
        mobileBg: 'bg-[#E6F7EE]',
        mobileAccent: 'text-[#1D9A5C]',
      },
      {
        to: '/farms',
        label: 'Kebun Saya',
        icon: Sprout,
        activeBadge: 'bg-[#B8E986]/22 text-[#B8E986]',
        activeText: 'text-[#B8E986]',
        mobileBg: 'bg-[#E6F7EE]',
        mobileAccent: 'text-[#174C38]',
      },
      {
        to: '/plants',
        label: 'Data Tanaman',
        icon: Leaf,
        activeBadge: 'bg-[#B8E986]/22 text-[#B8E986]',
        activeText: 'text-[#B8E986]',
        mobileBg: 'bg-[#ECFDF5]',
        mobileAccent: 'text-[#15803D]',
      },
    ],
  },
  {
    title: 'Pantau & Data',
    items: [
      {
        to: '/weather',
        label: 'Cuaca',
        icon: CloudSun,
        activeBadge: 'bg-[#B8E986]/22 text-[#B8E986]',
        activeText: 'text-[#B8E986]',
        mobileBg: 'bg-[#E6F7EE]',
        mobileAccent: 'text-[#174C38]',
      },
      {
        to: '/history',
        label: 'Riwayat',
        icon: History,
        activeBadge: 'bg-[#B8E986]/22 text-[#B8E986]',
        activeText: 'text-[#B8E986]',
        mobileBg: 'bg-[#E6F7EE]',
        mobileAccent: 'text-[#174C38]',
      },
      {
        to: '/insights',
        label: 'Analitik',
        icon: BarChart3,
        activeBadge: 'bg-[#B8E986]/22 text-[#B8E986]',
        activeText: 'text-[#B8E986]',
        mobileBg: 'bg-[#E6F7EE]',
        mobileAccent: 'text-[#174C38]',
      },
    ],
  },
  {
    title: 'Panduan & Edukasi',
    items: [
      {
        to: '/diseases',
        label: 'Info Penyakit',
        icon: BookOpen,
        activeBadge: 'bg-[#B8E986]/22 text-[#B8E986]',
        activeText: 'text-[#B8E986]',
        mobileBg: 'bg-[#E6F7EE]',
        mobileAccent: 'text-[#174C38]',
      },
      {
        to: '/education',
        label: 'Edukasi',
        icon: GraduationCap,
        activeBadge: 'bg-[#B8E986]/22 text-[#B8E986]',
        activeText: 'text-[#B8E986]',
        mobileBg: 'bg-[#E6F7EE]',
        mobileAccent: 'text-[#174C38]',
      },
    ],
  },
];

const SPRING_SLIDE = {
  type: 'spring' as const,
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
  const [expanded, setExpanded] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [appTourOpen, setAppTourOpen] = useState(false);
  const [pressedBottomBtn, setPressedBottomBtn] = useState<
    'expand' | 'auth' | null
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

  const triggerBottomFlash = (key: 'expand' | 'auth') => {
    setPressedBottomBtn(key);
    window.setTimeout(() => {
      setPressedBottomBtn((cur) => (cur === key ? null : cur));
    }, 360);
  };

  const handleToggleExpand = () => {
    triggerBottomFlash('expand');
    setExpanded((prev) => !prev);
  };

  const handleRequestSignOut = () => {
    triggerBottomFlash('auth');
    setMobileMenuOpen(false);
    setLogoutConfirmOpen(true);
  };

  const handleConfirmSignOut = () => {
    setLogoutConfirmOpen(false);
    navigate('/', { replace: true });
    void signOut();
  };

  const isSettingsActive = isRouteMatch(pathname, '/settings');
  const isLoginActive =
    isRouteMatch(pathname, '/login') || pressedBottomBtn === 'auth';
  const isDiagnosisActive = isRouteMatch(pathname, '/diagnosis');
  const isMoreActive =
    mobileMenuOpen ||
    ['/farms', '/plants', '/insights', '/diseases', '/education', '/settings'].some((r) =>
      isRouteMatch(pathname, r)
    );

  return (
    <LayoutGroup id="panenpulse-shell-nav">
      <div className="min-h-screen w-full overflow-x-clip bg-[#F3F4F1] text-[#18231D]">
        {/* Desktop iOS-style Slim / Expandable Sidebar */}
        <aside
          data-tour="nav-sidebar"
          className={cn(
            'hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:flex-col border-r border-[#E6E8E3] bg-[#F8F9F7] transition-all duration-200 ease-out',
            expanded ? 'lg:w-[260px]' : 'lg:w-[76px]'
          )}
        >
          {/* Edge-mounted Circular Collapse / Expand Button (attached on right sidebar border) */}
          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            onClick={handleToggleExpand}
            title={expanded ? 'Ciutkan navigasi' : 'Perluas navigasi'}
            aria-label={expanded ? 'Ciutkan navigasi' : 'Perluas navigasi'}
            className="absolute -right-3.5 top-5 z-40 flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#F3F4F1] bg-[#174C38] text-white shadow-[0_4px_12px_rgba(23,76,56,0.28)] hover:bg-[#103B2D] transition-colors cursor-pointer"
          >
            {expanded ? (
              <ChevronLeft className="h-3.5 w-3.5 stroke-[2.5]" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5 stroke-[2.5]" />
            )}
          </motion.button>

          <div
            className={cn(
              'flex h-[62px] items-center border-b border-[#E6E8E3]/70 px-4',
              expanded ? 'justify-start' : 'justify-center'
            )}
          >
            <BrandLogo to="/" compact={!expanded} className="min-w-0" />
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
                      data-tour={`nav-${item.to.replace('/', '')}`}
                      title={item.label}
                      aria-label={item.label}
                      aria-current={isActive ? 'page' : undefined}
                      className={cn(
                        'group relative flex items-center rounded-[13px] transition-colors duration-200',
                        expanded
                          ? 'gap-3 px-3 py-2 text-sm font-medium'
                          : 'h-10.5 w-10.5 mx-auto justify-center',
                        isActive
                          ? 'text-white'
                          : 'text-[#7C867F] hover:bg-[#EAECE7]/80 hover:text-[#3C4640]'
                      )}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="desktop-sidebar-active-pill"
                          transition={SPRING_SLIDE}
                          className="absolute inset-0 rounded-[13px] bg-gradient-to-r from-[#174C38] to-[#1D7A52] shadow-[0_6px_16px_rgba(23,76,56,0.28)]"
                        />
                      )}
                      <motion.span
                        animate={{ scale: isActive ? 1.05 : 1 }}
                        whileTap={{ scale: 0.92 }}
                        transition={SPRING_SLIDE}
                        className={cn(
                          'relative z-10 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors duration-200',
                          isActive ? item.activeBadge : 'bg-transparent'
                        )}
                      >
                        <Icon
                          className={cn(
                            'h-[18px] w-[18px] transition-colors duration-200',
                            isActive
                              ? item.activeText
                              : 'text-[#7C867F] group-hover:text-[#3C4640]'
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

          {/* Bottom Sidebar Controls — Pure Grey at Rest, Colored + Animated When Clicked/Active */}
          <div className="border-t border-[#E6E8E3] px-3 py-2.5 space-y-1">
            <Link
              to="/settings"
              data-tour="nav-settings"
              title="Pengaturan"
              aria-label="Pengaturan"
              aria-current={isSettingsActive ? 'page' : undefined}
              className={cn(
                'group relative flex items-center rounded-[13px] transition-colors duration-200',
                expanded
                  ? 'gap-3 px-3 py-2 text-sm font-medium'
                  : 'h-10.5 w-10.5 mx-auto justify-center',
                isSettingsActive
                  ? 'text-white'
                  : 'text-[#7C867F] hover:bg-[#EAECE7]/80 hover:text-[#3C4640]'
              )}
            >
              {isSettingsActive && (
                <motion.span
                  layoutId="desktop-sidebar-active-pill"
                  transition={SPRING_SLIDE}
                  className="absolute inset-0 rounded-[13px] bg-gradient-to-r from-[#174C38] to-[#1D7A52] shadow-[0_6px_16px_rgba(23,76,56,0.28)]"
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
                  'relative z-10 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors duration-200',
                  isSettingsActive
                    ? 'bg-[#B8E986]/22 text-[#B8E986]'
                    : 'bg-transparent'
                )}
              >
                <Settings
                  className={cn(
                    'h-[18px] w-[18px] transition-colors duration-200',
                    isSettingsActive
                      ? 'text-[#B8E986]'
                      : 'text-[#7C867F] group-hover:text-[#3C4640]'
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
                title={`Keluar (${user.email ?? 'Akun'})`}
                aria-label="Keluar dari akun"
                className={cn(
                  'group flex items-center rounded-[13px] transition-colors duration-200 cursor-pointer',
                  expanded
                    ? 'w-full gap-3 px-3 py-2 text-sm font-medium'
                    : 'h-10.5 w-10.5 mx-auto justify-center',
                  pressedBottomBtn === 'auth'
                    ? 'bg-[#FDECEC] text-[#DC2626]'
                    : 'text-[#7C867F] hover:bg-[#EAECE7] hover:text-[#3C4640]'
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
                onClick={() => triggerBottomFlash('auth')}
                title="Masuk ke Akun"
                aria-label="Masuk ke Akun"
                className={cn(
                  'group flex items-center rounded-[13px] transition-all duration-200 active:scale-95',
                  expanded
                    ? 'gap-3 px-3 py-2 text-sm font-medium'
                    : 'h-10.5 w-10.5 mx-auto justify-center',
                  isLoginActive
                    ? 'bg-[#174C38] text-[#B8E986] shadow-[0_4px_12px_rgba(23,76,56,0.22)]'
                    : 'text-[#7C867F] hover:bg-[#EAECE7] hover:text-[#3C4640]'
                )}
              >
                <motion.span
                  whileTap={{ scale: 0.9 }}
                  className={cn(
                    'inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors duration-200',
                    isLoginActive ? 'bg-[#1D9A5C]/25 text-[#B8E986]' : ''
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
          {!user ? (
            <Link
              to="/login"
              className="rounded-full border border-[#D5DDD2] bg-[#F5F7F3] px-4 py-1.5 text-xs font-semibold text-[#18231D] shadow-xs active:bg-[#174C38] active:text-white transition-colors"
            >
              Masuk
            </Link>
          ) : (
            <Link
              to="/settings"
              className={cn(
                'flex h-9 w-9 items-center justify-center rounded-full border transition-colors',
                isSettingsActive
                  ? 'border-[#14B8A6]/40 bg-[#E7F6F5] text-[#0D9488]'
                  : 'border-[#D5DDD2] bg-[#F5F7F3] text-[#18231D]'
              )}
              aria-label="Pengaturan Akun"
            >
              <User className="h-4 w-4" />
            </Link>
          )}
        </header>

        {/* Main Canvas */}
        <div
          className={cn(
            'min-w-0 w-full transition-all duration-200 ease-out',
            expanded ? 'lg:pl-[260px]' : 'lg:pl-[76px]'
          )}
        >
          <main className="mx-auto w-full min-w-0 max-w-[1440px] px-4 py-5 pb-28 sm:px-6 lg:px-8 lg:py-7 lg:pb-10">
            {children}
          </main>
        </div>

        {/* Mobile Dedicated Liquid-Glass Dock Navigation */}
        <nav
          data-tour="nav-mobile"
          aria-label="Navigasi Mobile"
          className="fixed inset-x-2.5 bottom-2.5 z-40 flex items-center justify-between gap-1 rounded-[24px] border border-white/85 bg-white/86 px-2 py-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_12px_34px_rgba(16,36,26,0.14)] backdrop-blur-xl lg:hidden"
        >
          {[
            {
              to: '/dashboard',
              label: 'Beranda',
              icon: LayoutGrid,
              activeBg: 'bg-[#E6F7EE] border border-[#1D9A5C]/25',
              activeText: 'text-[#174C38]',
              activeIcon: 'text-[#1D9A5C]',
            },
            {
              to: '/weather',
              label: 'Cuaca',
              icon: CloudSun,
              activeBg: 'bg-[#EBF4FD] border border-[#2563EB]/25',
              activeText: 'text-[#1D4ED8]',
              activeIcon: 'text-[#2563EB]',
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = isRouteMatch(pathname, tab.to) && !mobileMenuOpen;
            return (
              <Link
                key={tab.to}
                to={tab.to}
                data-tour={
                  tab.to === '/weather' ? 'mobile-weather' : 'mobile-dashboard'
                }
                className={cn(
                  'relative flex flex-1 min-w-0 min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-2xl px-1.5 py-1 text-[11px] font-semibold transition-colors duration-200',
                  active ? tab.activeText : 'text-[#7C867F]'
                )}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-dock-active-pill"
                    transition={SPRING_SLIDE}
                    className={cn('absolute inset-0 rounded-2xl', tab.activeBg)}
                  />
                )}
                <Icon
                  strokeWidth={2.1}
                  className={cn(
                    'relative z-10 h-5 w-5 transition-transform duration-200',
                    active ? `scale-105 ${tab.activeIcon}` : 'text-[#7C867F]'
                  )}
                />
                <span className="relative z-10 truncate max-w-full">{tab.label}</span>
              </Link>
            );
          })}

          <Link
            to="/diagnosis"
            data-tour="mobile-scan"
            aria-label="AI Diagnosis"
            className={cn(
              'relative flex shrink-0 -mt-5 mx-1 h-13 w-13 items-center justify-center rounded-2xl border-2 border-white bg-gradient-to-br from-[#1FA363] to-[#174C38] text-white shadow-[0_10px_24px_rgba(23,76,56,0.38)] transition-all duration-200 active:scale-95',
              isDiagnosisActive && 'ring-3 ring-[#B8E986] scale-105'
            )}
          >
            <ScanLine strokeWidth={2.2} className="h-5.5 w-5.5 text-[#E5FFCA]" />
          </Link>

          <Link
            to="/history"
            data-tour="mobile-history"
            className={cn(
              'relative flex flex-1 min-w-0 min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-2xl px-1.5 py-1 text-[11px] font-semibold transition-colors duration-200',
              isRouteMatch(pathname, '/history') && !mobileMenuOpen
                ? 'text-[#4338CA]'
                : 'text-[#7C867F]'
            )}
          >
            {isRouteMatch(pathname, '/history') && !mobileMenuOpen && (
              <motion.span
                layoutId="mobile-dock-active-pill"
                transition={SPRING_SLIDE}
                className="absolute inset-0 rounded-2xl border border-[#4F46E5]/25 bg-[#EEF0FD]"
              />
            )}
            <History
              strokeWidth={2.1}
              className={cn(
                'relative z-10 h-5 w-5 transition-transform duration-200',
                isRouteMatch(pathname, '/history') && !mobileMenuOpen
                  ? 'scale-105 text-[#4338CA]'
                  : 'text-[#7C867F]'
              )}
            />
            <span className="relative z-10 truncate max-w-full">Riwayat</span>
          </Link>

          <button
            type="button"
            data-tour="mobile-more"
            onClick={() => setMobileMenuOpen(true)}
            className={cn(
              'relative flex flex-1 min-w-0 min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-2xl px-1.5 py-1 text-[11px] font-semibold transition-colors duration-200 cursor-pointer',
              isMoreActive ? 'text-[#B45309]' : 'text-[#7C867F]'
            )}
          >
            {isMoreActive && (
              <motion.span
                layoutId="mobile-dock-active-pill"
                transition={SPRING_SLIDE}
                className="absolute inset-0 rounded-2xl border border-[#D97706]/25 bg-[#FEF5E6]"
              />
            )}
            <MoreHorizontal
              strokeWidth={2.1}
              className={cn(
                'relative z-10 h-5 w-5 transition-transform duration-200',
                isMoreActive ? 'scale-105 text-[#B45309]' : 'text-[#7C867F]'
              )}
            />
            <span className="relative z-10 truncate max-w-full">Lainnya</span>
          </button>
        </nav>

        <ResponsiveModal
          open={mobileMenuOpen}
          onClose={() => setMobileMenuOpen(false)}
          title="Menu PANENPULSE"
          subtitle="Akses modul kebun, analitik, panduan penyakit, dan pengaturan."
        >
          <div className="grid grid-cols-2 gap-2.5">
            {[
              {
                to: '/farms',
                label: 'Kebun Saya',
                icon: Sprout,
                activeBg: 'bg-[#E6F7EE] border-[#1D9A5C]/30 text-[#174C38]',
                activeTile: 'bg-[#1D9A5C] text-white',
              },
              {
                to: '/plants',
                label: 'Data Tanaman',
                icon: Leaf,
                activeBg: 'bg-[#ECFDF5] border-[#15803D]/30 text-[#14532D]',
                activeTile: 'bg-[#15803D] text-white',
              },
              {
                to: '/insights',
                label: 'Analitik',
                icon: BarChart3,
                activeBg: 'bg-[#FEF5E6] border-[#D97706]/30 text-[#92400E]',
                activeTile: 'bg-[#D97706] text-white',
              },
              {
                to: '/diseases',
                label: 'Info Penyakit',
                icon: BookOpen,
                activeBg: 'bg-[#FDECEC] border-[#DC2626]/30 text-[#991B1B]',
                activeTile: 'bg-[#DC2626] text-white',
              },
              {
                to: '/education',
                label: 'Edukasi',
                icon: GraduationCap,
                activeBg: 'bg-[#E6F7EE] border-[#1D9A5C]/30 text-[#174C38]',
                activeTile: 'bg-[#1D9A5C] text-white',
              },
              {
                to: '/settings',
                label: 'Pengaturan',
                icon: Settings,
                activeBg: 'bg-[#E7F6F5] border-[#0D9488]/30 text-[#115E59]',
                activeTile: 'bg-[#0D9488] text-white',
              },
            ].map((item) => {
              const Icon = item.icon;
              const active = isRouteMatch(pathname, item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileMenuOpen(false)}
                  className={cn(
                    'flex items-center gap-3 rounded-2xl border px-3.5 py-3 text-sm font-medium transition-all active:scale-95',
                    active
                      ? item.activeBg
                      : 'border-transparent bg-[#F6F7F4] text-[#5E6862] hover:bg-[#EAECE7]'
                  )}
                >
                  <span
                    className={cn(
                      'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition-colors',
                      active ? item.activeTile : 'bg-[#EAECE7] text-[#7C867F]'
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
              : 'Sesi akun Anda akan diakhiri dari perangkat ini.'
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
      <div className={compactHeader ? "mb-3 flex items-center justify-between gap-2 sm:mb-5" : "mb-5 sm:mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"}>
        <div className="min-w-0">
          <h1 className={compactHeader ? "truncate text-lg font-semibold tracking-tight text-[#18231D] sm:text-2xl" : "font-display text-2xl sm:text-[28px] font-semibold tracking-tight text-[#18231D]"}>
            {title}
          </h1>
          {subtitle && (
            <p className={compactHeader?"mt-0.5 truncate text-xs text-[#52665B]":"mt-0.5 text-xs sm:text-[13px] text-[#718078]"}>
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
