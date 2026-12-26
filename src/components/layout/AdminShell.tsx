import './appChrome.css';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LayoutGroup, motion } from 'framer-motion';
import {
  ArrowUpRight,
  BarChart3,
  Bell,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock,
  FileSpreadsheet,
  LogOut,
  Map,
  MapPin,
  Megaphone,
  Search,
  Settings,
  Sprout,
  User,
  Video,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { Button } from '@/components/ui/Button';
import { ResponsiveModal } from '@/components/ui/ResponsiveModal';
import { ALL_REGIONS_LABEL } from '@/data/regions';
import { useAuth } from '@/hooks/useAuth';
import { setDemoAdminRegion } from '@/services/demoAccountService';
import { listDemoAgencies } from '@/services/superAdminService';
import { cn } from '@/lib/utils';

interface AdminNavItem {
  to: string;
  label: string;
  keywords: string;
  icon: typeof BarChart3;
  exact?: boolean;
}

interface AdminNavSection {
  title: string;
  items: AdminNavItem[];
}

const ADMIN_NAV_SECTIONS: AdminNavSection[] = [
  {
    title: 'Command & Spasial',
    items: [
      {
        to: '/admin',
        label: 'Overview Global',
        keywords: 'dashboard command center indeks kesehatan kpi',
        icon: BarChart3,
        exact: true,
      },
      {
        to: '/admin/map',
        label: 'Peta 3D Wilayah',
        keywords: 'geospasial peta satelit 3d batas wilayah marker kebun',
        icon: Map,
      },
      {
        to: '/admin/cctv',
        label: 'CCTV & Satgas AI',
        keywords: 'cctv kamera monitoring satgas ai tracking webcam greenhouse blok',
        icon: Video,
      },
      {
        to: '/admin/farms',
        label: 'Data Kebun & Wilayah',
        keywords: 'direktori kebun petani pemilik risiko tabel',
        icon: Sprout,
      },
      {
        to: '/admin/curation',
        label: 'Kurasi Scan AI',
        keywords: 'verifikasi validasi label model mobilenet review',
        icon: ClipboardCheck,
      },
    ],
  },
  {
    title: 'Operasional & Data',
    items: [
      {
        to: '/admin/alerts',
        label: 'Peringatan Dini',
        keywords: 'broadcast wabah notifikasi ppl cuaca ekstrem',
        icon: Megaphone,
      },
      {
        to: '/admin/diseases',
        label: 'Katalog Penyakit',
        keywords: 'panduan obat gejala hawar bercak daun tomat',
        icon: BookOpen,
      },
      {
        to: '/admin/reports',
        label: 'Laporan & Dataset',
        keywords: 'ekspor csv json pdf a4 rekap retraining',
        icon: FileSpreadsheet,
      },
    ],
  },
];

const ALL_ADMIN_ROUTES: AdminNavItem[] = [
  ...ADMIN_NAV_SECTIONS.flatMap((s) => s.items),
  {
    to: '/admin/settings',
    label: 'Pengaturan',
    keywords: 'profil akun wilayah tema gelap terang keamanan',
    icon: Settings,
  },
];

const SPRING_SLIDE = {
  type: 'spring' as const,
  stiffness: 430,
  damping: 33,
};

function isAdminRouteMatch(
  pathname: string,
  to: string,
  exact?: boolean
): boolean {
  if (exact) return pathname === to;
  return pathname === to || pathname.startsWith(`${to}/`);
}

function formatHeaderClock(date: Date): string {
  const dayMonth = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
  }).format(date);
  const time = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
  return `${dayMonth} · ${time}`;
}

export function AdminShell({ children }: { children: ReactNode }) {
  const { user, isDemo, assignedRegion, signOut } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [expanded, setExpanded] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [regionMenuOpen, setRegionMenuOpen] = useState(false);
  const [clockLabel, setClockLabel] = useState(() =>
    formatHeaderClock(new Date())
  );

  const effectiveRegion = assignedRegion?.trim() || ALL_REGIONS_LABEL;
  const demoAgencies = useMemo(
    () => (isDemo ? listDemoAgencies() : []),
    [isDemo]
  );

  useEffect(() => {
    window.scrollTo(0, 0);
    setSearchQuery('');
    setRegionMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setClockLabel(formatHeaderClock(new Date()));
    }, 30_000);
    return () => window.clearInterval(id);
  }, []);

  const handleConfirmSignOut = () => {
    setLogoutConfirmOpen(false);
    setMobileMenuOpen(false);
    navigate('/admin/login', { replace: true });
    void signOut();
  };

  const isSettingsActive = isAdminRouteMatch(pathname, '/admin/settings');
  const isMapActive = isAdminRouteMatch(pathname, '/admin/map');
  const isFarmsActive = isAdminRouteMatch(pathname, '/admin/farms');
  const isCctvActive = isAdminRouteMatch(pathname, '/admin/cctv');
  const isFixedViewport = isFarmsActive || isCctvActive;

  const activeRouteMeta = useMemo(
    () =>
      ALL_ADMIN_ROUTES.find((r) => isAdminRouteMatch(pathname, r.to, r.exact)) ??
      ALL_ADMIN_ROUTES[0],
    [pathname]
  );

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return ALL_ADMIN_ROUTES.filter(
      (r) =>
        r.label.toLowerCase().includes(q) ||
        r.keywords.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const userName =
    typeof user?.user_metadata?.full_name === 'string' &&
    user.user_metadata.full_name.trim()
      ? user.user_metadata.full_name.trim()
      : 'Petugas Dinas / PPL';
  const userInitial = userName.slice(0, 1).toUpperCase();

  return (
    <LayoutGroup id="panenpulse-admin-shell-nav">
      <div className="min-h-screen w-full overflow-x-clip bg-[#F3F4F1] text-[#18231D]">
        {/* Desktop Admin Sidebar — unified Botanical Light canvas (z-40 so collapse toggle always sits cleanly above z-30 top header) */}
        <aside
          className={cn(
            'hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-40 lg:flex lg:flex-col border-r border-[#E4E8E1] bg-[#F8F9F7] transition-all duration-200 ease-out',
            expanded ? 'lg:w-[260px]' : 'lg:w-[76px]'
          )}
        >
          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            onClick={() => setExpanded((prev) => !prev)}
            title={expanded ? 'Ciutkan navigasi admin' : 'Perluas navigasi admin'}
            aria-label={
              expanded ? 'Ciutkan navigasi admin' : 'Perluas navigasi admin'
            }
            className="absolute -right-3.5 top-5 z-40 flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#F3F4F1] bg-[#174C38] text-white shadow-[0_4px_12px_rgba(23,76,56,0.28)] hover:bg-[#103B2D] transition-colors cursor-pointer"
          >
            {expanded ? (
              <ChevronLeft className="h-3.5 w-3.5 stroke-[2.5]" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5 stroke-[2.5]" />
            )}
          </motion.button>

          {/* Brand Header + Institutional Identity */}
          <div
            className={cn(
              'flex min-h-[68px] flex-col justify-center border-b border-[#E6E8E3]/80 px-4 py-2.5',
              expanded ? 'items-start' : 'items-center'
            )}
          >
            <BrandLogo to="/" compact={!expanded} className="min-w-0" />
            {expanded && (
              <span className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-[#EAF4EE] px-2.5 py-0.5 text-[10px] font-semibold tracking-wide text-[#174C38]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#229B69]" />
                Agricultural Intelligence
              </span>
            )}
          </div>

          {/* Admin Navigation Links */}
          <nav
            aria-label="Navigasi Dashboard Admin"
            className="flex-1 flex flex-col gap-3.5 px-3 py-3.5 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {ADMIN_NAV_SECTIONS.map((section, sectionIdx) => (
              <div key={section.title} className="flex flex-col gap-0.5">
                {expanded ? (
                  <p className="px-3 pb-1 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#8B9690] select-none">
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
                  const isActive = isAdminRouteMatch(
                    pathname,
                    item.to,
                    item.exact
                  );
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      title={item.label}
                      aria-label={item.label}
                      aria-current={isActive ? 'page' : undefined}
                      className={cn(
                        'group relative flex items-center rounded-[13px] transition-colors duration-200',
                        expanded
                          ? 'gap-3 px-3 py-2 text-[13.5px] font-medium'
                          : 'h-10.5 w-10.5 mx-auto justify-center',
                        isActive
                          ? 'text-white'
                          : 'text-[#66766D] hover:bg-[#EAECE7]/85 hover:text-[#18231D]'
                      )}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="admin-sidebar-active-pill"
                          transition={SPRING_SLIDE}
                          className="absolute inset-0 rounded-[13px] bg-gradient-to-r from-[#174C38] to-[#1D7A52] shadow-[0_6px_16px_rgba(23,76,56,0.26)]"
                        />
                      )}
                      <motion.span
                        animate={{ scale: isActive ? 1.05 : 1 }}
                        whileTap={{ scale: 0.92 }}
                        transition={SPRING_SLIDE}
                        className={cn(
                          'relative z-10 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors duration-200',
                          isActive
                            ? 'bg-[#B8E986]/22 text-[#B8E986]'
                            : 'bg-transparent'
                        )}
                      >
                        <Icon
                          className={cn(
                            'h-[17px] w-[17px] transition-colors duration-200',
                            isActive
                              ? 'text-[#B8E986]'
                              : 'text-[#718078] group-hover:text-[#18231D]'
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

          {/* Bottom Admin Controls */}
          <div className="border-t border-[#E6E8E3] px-3 py-2.5 space-y-1">
            <Link
              to="/admin/settings"
              title="Pengaturan Admin"
              aria-label="Pengaturan Admin"
              aria-current={isSettingsActive ? 'page' : undefined}
              className={cn(
                'group relative flex items-center rounded-[13px] transition-colors duration-200',
                expanded
                  ? 'gap-3 px-3 py-2 text-[13.5px] font-medium'
                  : 'h-10.5 w-10.5 mx-auto justify-center',
                isSettingsActive
                  ? 'text-white'
                  : 'text-[#66766D] hover:bg-[#EAECE7]/85 hover:text-[#18231D]'
              )}
            >
              {isSettingsActive && (
                <motion.span
                  layoutId="admin-sidebar-active-pill"
                  transition={SPRING_SLIDE}
                  className="absolute inset-0 rounded-[13px] bg-gradient-to-r from-[#174C38] to-[#1D7A52] shadow-[0_6px_16px_rgba(23,76,56,0.26)]"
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
                    'h-[17px] w-[17px] transition-colors duration-200',
                    isSettingsActive
                      ? 'text-[#B8E986]'
                      : 'text-[#718078] group-hover:text-[#18231D]'
                  )}
                />
              </motion.span>
              {expanded && (
                <span className="relative z-10 truncate">Pengaturan</span>
              )}
            </Link>

            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={() => setLogoutConfirmOpen(true)}
              title="Keluar"
              aria-label="Keluar dari akun"
              className={cn(
                'group flex items-center rounded-[13px] text-[#66766D] hover:bg-[#EAECE7] hover:text-[#18231D] transition-colors duration-200 cursor-pointer',
                expanded
                  ? 'w-full gap-3 px-3 py-2 text-[13.5px] font-medium'
                  : 'h-10.5 w-10.5 mx-auto justify-center'
              )}
            >
              <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg">
                <LogOut className="h-[17px] w-[17px]" />
              </span>
              {expanded && <span className="truncate">Keluar</span>}
            </motion.button>
          </div>
        </aside>

        {/* Mobile Top Bar — unified with Farmer Portal */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-white/80 bg-white/88 px-4 shadow-[0_4px_20px_rgba(16,36,26,0.06)] backdrop-blur-xl lg:hidden">
          <div className="flex items-center gap-2 min-w-0">
            <BrandLogo to="/" />
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link
              to="/admin/alerts"
              aria-label="Peringatan Dini"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[#D5DDD2] bg-[#F5F7F3] text-[#18231D]"
            >
              <Bell className="h-4 w-4" />
            </Link>
            <Link
              to="/admin/settings"
              className={cn(
                'flex h-9 w-9 items-center justify-center rounded-full border transition-colors',
                isSettingsActive
                  ? 'border-[#174C38]/40 bg-[#EAF4EE] text-[#174C38]'
                  : 'border-[#D5DDD2] bg-[#F5F7F3] text-[#18231D]'
              )}
              aria-label="Pengaturan & Profil Akun"
            >
              <User className="h-4 w-4" />
            </Link>
          </div>
        </header>

        {/* Main Content Canvas */}
        <div
          className={cn(
            'min-w-0 transition-all duration-200 ease-out',
            expanded ? 'lg:pl-[260px]' : 'lg:pl-[76px]'
          )}
        >
          {/* Desktop Institutional Command Top Header */}
          <header className="sticky top-0 z-30 hidden lg:flex h-[62px] items-center justify-between gap-3 border-b border-[#E4E8E1] bg-[#F8F9F7]/94 px-5 xl:px-7 backdrop-blur-md">
            {/* Left: Breadcrumb Navigation */}
            <div className="flex items-center gap-2 text-xs min-w-0 shrink">
              <Link
                to="/admin"
                className="font-semibold text-[#66766D] hover:text-[#174C38] transition-colors shrink-0"
              >
                Dinas Pertanian
              </Link>
              <ChevronRight className="h-3.5 w-3.5 text-[#A0ACA5] shrink-0" />
              <span className="font-semibold text-[#18231D] truncate">
                {activeRouteMeta?.label ?? 'Overview Global'}
              </span>
            </div>

            {/* Center: Global Module Search */}
            <div className="relative w-full max-w-[220px] xl:max-w-[290px] min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7D8C84]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setSearchQuery('');
                  if (e.key === 'Enter' && searchMatches[0]) {
                    navigate(searchMatches[0].to);
                    setSearchQuery('');
                  }
                }}
                placeholder="Cari modul, peta 3D, kurasi, laporan..."
                aria-label="Pencarian modul admin"
                className="h-9 w-full rounded-full border border-[#DDE4DC] bg-white pl-9 pr-3.5 text-xs text-[#18231D] placeholder:text-[#8B9690] focus:border-[#174C38] focus:outline-none"
              />
              {searchQuery.trim() && (
                <div className="absolute left-0 right-0 top-11 z-40 rounded-2xl border border-[#DCE5DA] bg-white p-1.5 shadow-[0_14px_34px_rgba(16,44,32,0.14)]">
                  {searchMatches.length === 0 ? (
                    <p className="px-3 py-2.5 text-xs text-[#66766D]">
                      Modul tidak ditemukan.
                    </p>
                  ) : (
                    searchMatches.map((item) => {
                      const Icon = item.icon;
                      return (
                        <Link
                          key={item.to}
                          to={item.to}
                          onClick={() => setSearchQuery('')}
                          className="flex items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#18231D] hover:bg-[#EFF5F0] transition-colors"
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <Icon className="h-3.5 w-3.5 shrink-0 text-[#174C38]" />
                            <span className="truncate">{item.label}</span>
                          </span>
                          <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#8B9690]" />
                        </Link>
                      );
                    })
                  )}
                </div>
              )}
            </div>

            {/* Right: Region Selector, Live Clock, Notification Bell, Role & Profile */}
            <div className="flex items-center gap-2.5 shrink-0">
              {/* Region Pill (interactive switcher in Demo mode) */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    if (isDemo && demoAgencies.length > 0) {
                      setRegionMenuOpen((prev) => !prev);
                    } else {
                      navigate('/admin/settings');
                    }
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#DCE5DA] bg-white px-3 text-xs font-semibold text-[#174C38] hover:border-[#174C38]/40 transition-colors cursor-pointer"
                  title="Wilayah kerja aktif"
                >
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-[#229B69]" />
                  <span className="max-w-[140px] truncate">{effectiveRegion}</span>
                  {isDemo && demoAgencies.length > 0 && (
                    <ChevronDown className="h-3.5 w-3.5 text-[#7D8C84]" />
                  )}
                </button>

                {regionMenuOpen && isDemo && demoAgencies.length > 0 && (
                  <div className="absolute right-0 top-11 z-40 w-64 rounded-2xl border border-[#DCE5DA] bg-white p-1.5 shadow-[0_14px_34px_rgba(16,44,32,0.14)]">
                    <p className="px-3 py-1.5 text-[10.5px] font-semibold text-[#7D8C84]">
                      Ganti Wilayah Kerja (Demo)
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setDemoAdminRegion(ALL_REGIONS_LABEL);
                        setRegionMenuOpen(false);
                      }}
                      className={cn(
                        'flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer',
                        effectiveRegion === ALL_REGIONS_LABEL
                          ? 'bg-[#EAF4EE] font-semibold text-[#174C38]'
                          : 'text-[#18231D] hover:bg-[#F5F7F4]'
                      )}
                    >
                      <span>{ALL_REGIONS_LABEL} (Nasional)</span>
                    </button>
                    {demoAgencies.map((agency) => (
                      <button
                        key={agency.id}
                        type="button"
                        onClick={() => {
                          setDemoAdminRegion(agency.region);
                          setRegionMenuOpen(false);
                        }}
                        className={cn(
                          'flex w-full flex-col rounded-xl px-3 py-2 text-left transition-colors cursor-pointer',
                          effectiveRegion === agency.region
                            ? 'bg-[#EAF4EE] text-[#174C38]'
                            : 'text-[#18231D] hover:bg-[#F5F7F4]'
                        )}
                      >
                        <span className="text-xs font-semibold truncate">
                          {agency.region}
                        </span>
                        <span className="text-[10.5px] text-[#66766D] truncate">
                          {agency.agencyName}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Live Operational Date & Time */}
              <div className="hidden 2xl:inline-flex h-9 items-center gap-1.5 rounded-full border border-[#E4E8E1] bg-white px-3 text-[11.5px] font-medium text-[#5E6D64] tabular-nums">
                <Clock className="h-3.5 w-3.5 text-[#7D8C84]" />
                <span>{clockLabel}</span>
              </div>

              {/* Early Warning Notification Shortcut */}
              <Link
                to="/admin/alerts"
                title="Pusat Peringatan Dini"
                aria-label="Pusat Peringatan Dini"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[#DCE5DA] bg-white text-[#4E5E55] hover:border-[#174C38]/40 hover:text-[#174C38] transition-colors"
              >
                <Bell className="h-4 w-4" />
              </Link>

              {/* Profile & Role Pill */}
              <Link
                to="/admin/settings"
                className="inline-flex h-9 items-center gap-2 rounded-full border border-[#DCE5DA] bg-white pl-1.5 pr-3 hover:border-[#174C38]/40 transition-colors"
                title={user?.email ?? userName}
              >
                <span className="flex h-6.5 w-6.5 items-center justify-center rounded-full bg-[#174C38] text-[11px] font-bold text-[#B8E986]">
                  {userInitial}
                </span>
                <span className="text-xs font-semibold text-[#18231D]">
                  Dinas / PPL
                </span>
              </Link>
            </div>
          </header>

          <main
            className={cn(
              'min-w-0',
              isMapActive
                ? 'pb-24 lg:pb-0'
                : isFixedViewport
                  ? 'pb-28 lg:pb-0 lg:h-[calc(100dvh-62px)] lg:overflow-hidden'
                  : 'pb-28 lg:pb-10'
            )}
          >
            <div
              className={cn(
                'mx-auto w-full',
                isMapActive
                  ? 'max-w-none p-2.5 sm:p-3 lg:p-4'
                  : isFixedViewport
                    ? 'max-w-[1440px] px-4 py-3.5 sm:px-6 lg:px-7 lg:py-3.5 lg:h-full lg:flex lg:flex-col'
                    : 'max-w-[1380px] px-4 py-5 sm:px-6 lg:px-8 lg:py-6'
              )}
            >
              {children}
            </div>
          </main>
        </div>

        {/* Mobile Bottom Dock — identical sage-dock style as Farmer Portal */}
        <nav aria-label="Navigasi Mobile Admin" className="sage-dock">
          {[
            { to: '/admin', label: 'Overview', icon: BarChart3, exact: true },
            { to: '/admin/map', label: 'Peta 3D', icon: Map },
            { to: '/admin/farms', label: 'Kebun', icon: Sprout },
            { to: '/admin/curation', label: 'Kurasi', icon: ClipboardCheck },
          ].map((item) => {
            const Icon = item.icon;
            const active = isAdminRouteMatch(pathname, item.to, item.exact);
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={active ? 'page' : undefined}
              >
                <span className="dock-icon">
                  <Icon size={21} aria-hidden="true" />
                </span>
                <span>{item.label}</span>
              </Link>
            );
          })}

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

        {/* Mobile Admin Drawer */}
        <ResponsiveModal
          open={mobileMenuOpen}
          onClose={() => setMobileMenuOpen(false)}
          title="Menu Dinas / PPL"
          subtitle={`Wilayah aktif: ${effectiveRegion}`}
        >
          <div className="grid grid-cols-2 gap-2.5">
            {[
              {
                to: '/admin/alerts',
                label: 'Peringatan Dini',
                icon: Megaphone,
                activeBg: 'bg-[#E6F7EE] border-[#1D9A5C]/30 text-[#174C38]',
                activeTile: 'bg-[#1D9A5C] text-white',
              },
              {
                to: '/admin/diseases',
                label: 'Katalog Penyakit',
                icon: BookOpen,
                activeBg: 'bg-[#FDECEC] border-[#DC2626]/30 text-[#991B1B]',
                activeTile: 'bg-[#DC2626] text-white',
              },
              {
                to: '/admin/reports',
                label: 'Laporan & Dataset',
                icon: FileSpreadsheet,
                activeBg: 'bg-[#FEF5E6] border-[#D97706]/30 text-[#92400E]',
                activeTile: 'bg-[#D97706] text-white',
              },
              {
                to: '/admin/settings',
                label: 'Profil & Pengaturan',
                icon: Settings,
                activeBg: 'bg-[#E7F6F5] border-[#0D9488]/30 text-[#115E59]',
                activeTile: 'bg-[#0D9488] text-white',
              },
            ].map((item) => {
              const Icon = item.icon;
              const active = isAdminRouteMatch(pathname, item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileMenuOpen(false)}
                  className={cn(
                    'flex items-center gap-2.5 rounded-2xl border px-3 py-3 text-xs sm:text-sm font-semibold leading-tight transition-all active:scale-95',
                    active
                      ? item.activeBg
                      : 'border-transparent bg-[#F6F7F4] text-[#5E6862] hover:bg-[#EAECE7]'
                  )}
                >
                  <span
                    className={cn(
                      'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition-colors',
                      active
                        ? item.activeTile
                        : 'bg-[#EAECE7] text-[#7C867F]'
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="leading-snug">{item.label}</span>
                </Link>
              );
            })}
          </div>

          <div className="mt-4 border-t border-[#E6E8E3] pt-4">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setLogoutConfirmOpen(true);
              }}
              className="flex w-full items-center justify-center gap-2 rounded-full border border-[#E6E8E3] bg-[#F6F7F4] py-2.5 text-xs font-semibold text-[#5E6862] active:bg-[#FDECEC] active:text-[#DC2626] transition-colors cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Keluar dari Akun</span>
            </button>
          </div>
        </ResponsiveModal>

        {/* Logout Confirmation */}
        <ResponsiveModal
          open={logoutConfirmOpen}
          onClose={() => setLogoutConfirmOpen(false)}
          title="Keluar dari Portal Dinas / PPL?"
          subtitle={
            user?.email
              ? `Sesi Dinas Pertanian / PPL (${user.email}) akan diakhiri.`
              : 'Anda perlu masuk kembali untuk mengakses panel operasional Dinas / PPL.'
          }
        >
          <div className="flex justify-end gap-2.5 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setLogoutConfirmOpen(false)}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="danger"
              onClick={handleConfirmSignOut}
            >
              Ya, Keluar
            </Button>
          </div>
        </ResponsiveModal>
      </div>
    </LayoutGroup>
  );
}
