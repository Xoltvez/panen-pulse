import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LayoutGroup, motion } from 'framer-motion';
import {
  BarChart3,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Cpu,
  LogOut,
  MoreHorizontal,
  Settings,
  ShieldCheck,
  Users,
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
        to: '/admin/curation',
        label: 'Kurasi Scan AI',
        icon: ClipboardCheck,
      },
    ],
  },
  {
    title: 'Manajemen Sistem',
    items: [
      {
        to: '/admin/diseases',
        label: 'Katalog Penyakit',
        icon: BookOpen,
      },
      {
        to: '/admin/models',
        label: 'Model AI',
        icon: Cpu,
      },
      {
        to: '/admin/users',
        label: 'Pengguna & Peran',
        icon: Users,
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
  const { user, isDemo, signOut } = useAuth();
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
    navigate('/login', { replace: true });
    void signOut();
  };

  const isSettingsActive = isAdminRouteMatch(pathname, '/admin/settings');
  const isMoreActive =
    mobileMenuOpen ||
    ['/admin/models', '/admin/users', '/admin/settings'].some((route) =>
      isAdminRouteMatch(pathname, route)
    );

  return (
    <LayoutGroup id="panenpulse-admin-shell-nav">
      <div className="min-h-screen w-full overflow-x-clip bg-[#F3F4F1] text-[#18231D]">
        {/* Desktop Admin Sidebar (100% terpisah dari Sidebar Petani) */}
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

          {/* Brand + Admin Console Badge */}
          <div
            className={cn(
              'flex h-[62px] items-center border-b border-[#E6E8E3]/70 px-4',
              expanded ? 'justify-between gap-2' : 'justify-center'
            )}
          >
            <BrandLogo to="/admin" compact={!expanded} className="min-w-0" />
            {expanded && (
              <span className="shrink-0 rounded-full bg-[#174C38]/12 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#174C38]">
                Admin
              </span>
            )}
          </div>

          {/* Admin Identity Strip */}
          {expanded && (
            <div className="mx-3 mt-3 rounded-2xl border border-[#DCE5DF] bg-white px-3 py-2.5">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#174C38] text-[#B8E986]">
                  <ShieldCheck className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-[#18231D]">
                    {typeof user?.user_metadata?.full_name === 'string'
                      ? user.user_metadata.full_name
                      : 'Administrator'}
                  </p>
                  <p className="truncate text-[10px] text-[#5E6D64]">
                    {isDemo ? 'Sesi Demo Admin' : user?.email ?? 'Portal Admin'}
                  </p>
                </div>
              </div>
            </div>
          )}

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
              <span
                className={cn(
                  'relative z-10 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg',
                  isSettingsActive
                    ? 'bg-[#B8E986]/22 text-[#B8E986]'
                    : 'bg-transparent'
                )}
              >
                <Settings
                  className={cn(
                    'h-[18px] w-[18px]',
                    isSettingsActive
                      ? 'text-[#B8E986]'
                      : 'text-[#7C867F] group-hover:text-[#3C4640]'
                  )}
                />
              </span>
              {expanded && (
                <span className="relative z-10 truncate">Pengaturan</span>
              )}
            </Link>

            <button
              type="button"
              onClick={() => setLogoutConfirmOpen(true)}
              title="Keluar Admin"
              aria-label="Keluar Admin"
              className={cn(
                'group flex w-full items-center rounded-[13px] text-[#7C867F] hover:bg-[#FDECEC] hover:text-[#B91C1C] transition-colors duration-200 cursor-pointer',
                expanded
                  ? 'gap-3 px-3 py-2 text-sm font-medium'
                  : 'h-10.5 w-10.5 mx-auto justify-center'
              )}
            >
              <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg">
                <LogOut className="h-[18px] w-[18px]" />
              </span>
              {expanded && <span className="truncate">Keluar</span>}
            </button>
          </div>
        </aside>

        {/* Mobile Top Bar */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-[#E6E8E3] bg-[#F8F9F7]/95 px-4 backdrop-blur lg:hidden">
          <div className="flex items-center gap-2 min-w-0">
            <BrandLogo to="/admin" compact={false} className="min-w-0" />
            <span className="rounded-full bg-[#174C38]/12 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#174C38]">
              Admin
            </span>
          </div>
          <button
            type="button"
            onClick={() => setLogoutConfirmOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE5DF] bg-white px-3 py-1.5 text-xs font-semibold text-[#5E6D64] active:bg-[#FDECEC] active:text-[#B91C1C] cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Keluar</span>
          </button>
        </header>

        {/* Main Content Canvas */}
        <main
          className={cn(
            'min-w-0 transition-all duration-200 ease-out pb-24 lg:pb-10',
            expanded ? 'lg:pl-[260px]' : 'lg:pl-[76px]'
          )}
        >
          <div className="mx-auto w-full max-w-[1380px] px-4 py-5 sm:px-6 lg:px-8 lg:py-7">
            {children}
          </div>
        </main>

        {/* Mobile Bottom Bar (Admin-only) */}
        <nav
          aria-label="Navigasi Mobile Admin"
          className="fixed inset-x-3 bottom-3 z-30 flex items-center justify-around rounded-[26px] border border-[#E6E8E3] bg-white/95 px-2 py-2 shadow-[0_12px_32px_rgba(24,35,29,0.12)] backdrop-blur lg:hidden"
        >
          {[
            { to: '/admin', label: 'Overview', icon: BarChart3, exact: true },
            { to: '/admin/curation', label: 'Kurasi', icon: ClipboardCheck },
            { to: '/admin/diseases', label: 'Katalog', icon: BookOpen },
          ].map((item) => {
            const Icon = item.icon;
            const active = isAdminRouteMatch(pathname, item.to, item.exact);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  'flex flex-col items-center gap-1 rounded-2xl px-3.5 py-1.5 text-[11px] font-semibold transition-colors',
                  active
                    ? 'bg-[#EAF4EE] text-[#174C38]'
                    : 'text-[#6B7B72]'
                )}
              >
                <Icon className="h-4.5 w-4.5" />
                <span>{item.label}</span>
              </Link>
            );
          })}

          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className={cn(
              'flex flex-col items-center gap-1 rounded-2xl px-3.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer',
              isMoreActive ? 'bg-[#EAF4EE] text-[#174C38]' : 'text-[#6B7B72]'
            )}
          >
            <MoreHorizontal className="h-4.5 w-4.5" />
            <span>Sistem</span>
          </button>
        </nav>

        {/* Mobile Admin Drawer */}
        <ResponsiveModal
          open={mobileMenuOpen}
          onClose={() => setMobileMenuOpen(false)}
          title="Menu Sistem Admin"
          subtitle="Kelola model AI, pengguna, dan pengaturan portal admin."
        >
          <div className="grid grid-cols-1 gap-2">
            {[
              { to: '/admin/models', label: 'Model AI', icon: Cpu },
              { to: '/admin/users', label: 'Pengguna & Peran', icon: Users },
              { to: '/admin/settings', label: 'Pengaturan Admin', icon: Settings },
            ].map((item) => {
              const Icon = item.icon;
              const active = isAdminRouteMatch(pathname, item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileMenuOpen(false)}
                  className={cn(
                    'flex items-center gap-3 rounded-2xl border px-3.5 py-3 text-sm font-medium transition-all',
                    active
                      ? 'border-[#174C38]/30 bg-[#E6F7EE] text-[#174C38]'
                      : 'border-transparent bg-[#F6F7F4] text-[#5E6862]'
                  )}
                >
                  <span
                    className={cn(
                      'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl',
                      active
                        ? 'bg-[#174C38] text-[#B8E986]'
                        : 'bg-[#EAECE7] text-[#7C867F]'
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </ResponsiveModal>

        {/* Logout Confirmation */}
        <ResponsiveModal
          open={logoutConfirmOpen}
          onClose={() => setLogoutConfirmOpen(false)}
          title="Keluar dari Portal Admin?"
          subtitle={
            user?.email
              ? `Sesi administrator (${user.email}) akan diakhiri.`
              : 'Sesi administrator akan diakhiri dari perangkat ini.'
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
