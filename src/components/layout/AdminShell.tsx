import './appChrome.css';
import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LayoutGroup, motion } from 'framer-motion';
import {
  BarChart3,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  FileSpreadsheet,
  LogOut,
  Map,
  Megaphone,
  Settings,
  Sprout,
  User,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { Button } from '@/components/ui/Button';
import { ResponsiveModal } from '@/components/ui/ResponsiveModal';
import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/lib/utils';

interface AdminNavItem {
  to: string;
  label: string;
  icon: typeof BarChart3;
  exact?: boolean;
}

interface AdminNavSection {
  title: string;
  items: AdminNavItem[];
}

const ADMIN_NAV_SECTIONS: AdminNavSection[] = [
  {
    title: 'Monitoring',
    items: [
      {
        to: '/admin',
        label: 'Overview Global',
        icon: BarChart3,
        exact: true,
      },
      {
        to: '/admin/map',
        label: 'Peta 3D Wilayah',
        icon: Map,
      },
      {
        to: '/admin/farms',
        label: 'Data Kebun & Wilayah',
        icon: Sprout,
      },
      {
        to: '/admin/curation',
        label: 'Kurasi Scan AI',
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
        icon: Megaphone,
      },
      {
        to: '/admin/diseases',
        label: 'Katalog Penyakit',
        icon: BookOpen,
      },
      {
        to: '/admin/reports',
        label: 'Laporan & Dataset',
        icon: FileSpreadsheet,
      },
    ],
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

export function AdminShell({ children }: { children: ReactNode }) {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [expanded, setExpanded] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  const handleConfirmSignOut = () => {
    setLogoutConfirmOpen(false);
    setMobileMenuOpen(false);
    navigate('/admin/login', { replace: true });
    void signOut();
  };

  const isSettingsActive = isAdminRouteMatch(pathname, '/admin/settings');
  const isMapActive = isAdminRouteMatch(pathname, '/admin/map');

  return (
    <LayoutGroup id="panenpulse-admin-shell-nav">
      <div className="min-h-screen w-full overflow-x-clip bg-[#F3F4F1] text-[#18231D]">
        {/* Desktop Admin Sidebar */}
        <aside
          className={cn(
            'hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:flex-col border-r border-[#E6E8E3] bg-[#F8F9F7] transition-all duration-200 ease-out',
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

          {/* Brand Header — identical 62px clean layout as Farmer Sidebar */}
          <div
            className={cn(
              'flex h-[62px] items-center border-b border-[#E6E8E3]/70 px-4',
              expanded ? 'justify-start' : 'justify-center'
            )}
          >
            <BrandLogo to="/admin" compact={!expanded} className="min-w-0" />
          </div>

          {/* Admin Navigation Links */}
          <nav
            aria-label="Navigasi Dashboard Admin"
            className="flex-1 flex flex-col gap-3 px-3 py-3 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {ADMIN_NAV_SECTIONS.map((section, sectionIdx) => (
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
                          ? 'gap-3 px-3 py-2 text-sm font-medium'
                          : 'h-10.5 w-10.5 mx-auto justify-center',
                        isActive
                          ? 'text-white'
                          : 'text-[#7C867F] hover:bg-[#EAECE7]/80 hover:text-[#3C4640]'
                      )}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="admin-sidebar-active-pill"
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
                          isActive
                            ? 'bg-[#B8E986]/22 text-[#B8E986]'
                            : 'bg-transparent'
                        )}
                      >
                        <Icon
                          className={cn(
                            'h-[18px] w-[18px] transition-colors duration-200',
                            isActive
                              ? 'text-[#B8E986]'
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
                  ? 'gap-3 px-3 py-2 text-sm font-medium'
                  : 'h-10.5 w-10.5 mx-auto justify-center',
                isSettingsActive
                  ? 'text-white'
                  : 'text-[#7C867F] hover:bg-[#EAECE7]/80 hover:text-[#3C4640]'
              )}
            >
              {isSettingsActive && (
                <motion.span
                  layoutId="admin-sidebar-active-pill"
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

            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={() => setLogoutConfirmOpen(true)}
              title="Keluar"
              aria-label="Keluar dari akun"
              className={cn(
                'group flex items-center rounded-[13px] text-[#7C867F] hover:bg-[#EAECE7] hover:text-[#3C4640] transition-colors duration-200 cursor-pointer',
                expanded
                  ? 'w-full gap-3 px-3 py-2 text-sm font-medium'
                  : 'h-10.5 w-10.5 mx-auto justify-center'
              )}
            >
              <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg">
                <LogOut className="h-[18px] w-[18px]" />
              </span>
              {expanded && <span className="truncate">Keluar</span>}
            </motion.button>
          </div>
        </aside>

        {/* Mobile Top Bar — unified with Farmer Portal */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-white/80 bg-white/84 px-4 shadow-[0_4px_20px_rgba(16,36,26,0.06)] backdrop-blur-xl lg:hidden">
          <BrandLogo to="/admin" />
          <Link
            to="/admin/settings"
            className={cn(
              'flex h-9 w-9 items-center justify-center rounded-full border transition-colors',
              isSettingsActive
                ? 'border-[#14B8A6]/40 bg-[#E7F6F5] text-[#0D9488]'
                : 'border-[#D5DDD2] bg-[#F5F7F3] text-[#18231D]'
            )}
            aria-label="Pengaturan & Profil Akun"
          >
            <User className="h-4 w-4" />
          </Link>
        </header>

        {/* Main Content Canvas */}
        <main
          className={cn(
            'min-w-0 transition-all duration-200 ease-out',
            isMapActive ? 'pb-24 lg:pb-0' : 'pb-28 lg:pb-10',
            expanded ? 'lg:pl-[260px]' : 'lg:pl-[76px]'
          )}
        >
          <div
            className={cn(
              'mx-auto w-full',
              isMapActive
                ? 'max-w-none p-2.5 sm:p-3 lg:p-4'
                : 'max-w-[1380px] px-4 py-5 sm:px-6 lg:px-8 lg:py-7'
            )}
          >
            {children}
          </div>
        </main>

        {/* Mobile Bottom Dock — identical sage-dock style as Farmer Portal (flush items) */}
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
          subtitle="Akses peringatan dini, katalog penyakit, ekspor dataset, dan profil."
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
                    'flex items-center gap-3 rounded-2xl border px-3.5 py-3 text-sm font-medium transition-all active:scale-95',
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
                  <span className="truncate">{item.label}</span>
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
              : 'Sesi Dinas Pertanian / PPL akan diakhiri dari perangkat ini.'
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
              Ya, Keluar
            </Button>
          </div>
        </ResponsiveModal>
      </div>
    </LayoutGroup>
  );
}
